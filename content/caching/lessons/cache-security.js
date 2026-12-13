import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Shared world: Shoppers (top-left) and Attacker / Tenant B (bottom-left),
// CDN Edge zone (globe + edge cache log), Guard / ACL (top-center shield),
// Product page (origin app server), Valkey L2 zone (layers + kv cache log),
// and a bottom diagnostic panel showing wire headers, cache keys, or Valkey ACLs.
const shoppers = (o = {}) => box(76, 142, 'Shoppers', { icon: 'users', tone: 'orange', sub: '900 req/min', ...o });
const attacker = (o = {}) => box(76, 276, 'Attacker', { icon: 'alert', tone: 'red', sub: 'crafted HTTP', ...o });
const tenantB = (o = {}) => box(76, 276, 'Tenant B', { icon: 'user', tone: 'orange', sub: 'B2B catalog', ...o });

const cdnZone = (o = {}) => zone(280, 212, 174, 236, 'CDN Edge', { tone: 'teal', ...o });
const cdn = (o = {}) => box(280, 154, 'CDN Edge', { icon: 'globe', tone: 'teal', sub: 'shared PoP', ...o });
const edgeLog = (keys, o = {}) =>
  log(280, 268, 'edge cache', { slots: 3, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'teal', ...o });

const guard = (o = {}) => box(496, 42, 'Guard / ACL', { icon: 'shield', tone: 'amber', sub: 'edge + ACL', ...o });
const origin = (o = {}) => box(496, 154, 'Product page', { icon: 'service', tone: 'blue', sub: 'origin app', ...o });

const vkZone = (o = {}) => zone(706, 212, 168, 236, 'Valkey L2', { tone: 'teal', ...o });
const valkey = (o = {}) => box(706, 154, 'Valkey L2', { icon: 'layers', tone: 'teal', sub: 'shared cache', ...o });
const vkLog = (keys, o = {}) =>
  log(706, 268, 'keyspace', { slots: 3, to: keys.length, keys, labelAt: 'top', offsets: false, tone: 'teal', ...o });

const info = (title, lines, o = {}) => panel(426, 428, title, lines, { w: 480, ...o });

const baseLinks = ({ req = {}, cdnToOrig = {}, origToVk = {} } = {}) => ({
  req: link('shoppers', 'cdn', { label: 'GET', fromSide: 'r', toSide: 'l', toShift: -10, labelAt: 0.48, ...req }),
  cdnToOrig: link('cdn', 'origin', { label: 'miss', fromSide: 'r', toSide: 'l', labelAt: 0.5, ...cdnToOrig }),
  origToVk: link('origin', 'valkey', { label: 'GET/SET', fromSide: 'r', toSide: 'l', labelAt: 0.5, ...origToVk }),
});

const atkLink = (o = {}) =>
  link('attacker', 'cdn', {
    label: 'GET',
    fromSide: 'r',
    toSide: 'l',
    toShift: 12,
    mid: 0.24,
    labelAt: 0.46,
    ...o,
  });

const tenantBLink = (o = {}) =>
  link('tenantB', 'cdn', {
    label: 'Tenant B',
    fromSide: 'r',
    toSide: 'l',
    toShift: 12,
    mid: 0.24,
    labelAt: 0.46,
    ...o,
  });

const guardHttpLinks = ({ gCdn = {}, gOrig = {} } = {}) => ({
  gCdn: link('guard', 'cdn', { label: 'edge rule', fromSide: 'l', toSide: 't', toShift: 12, labelAt: 0.34, tone: 'amber', ...gCdn }),
  gOrig: link('guard', 'origin', { label: 'policy', fromSide: 'b', toSide: 't', labelAt: 0.5, tone: 'amber', ...gOrig }),
});

const guardVkLinks = (o = {}) => ({
  gVk: link('guard', 'valkey', { label: '~tenant:a:*', fromSide: 'r', toSide: 't', toShift: -10, labelAt: 0.34, tone: 'amber', ...o }),
});

const settledScene = scene(
  {
    shoppers: shoppers({ sub: 'Tenant A', tags: [tag('0 poison · 0 leak', 'green')] }),
    tenantB: tenantB({ tags: [tag('isolated prefix', 'green')] }),
    cdnZone: cdnZone(),
    cdn: cdn({ sub: 'stripped + norm', tags: [tag('no-store /acct', 'green')] }),
    edgeLog: edgeLog(['A'], { marks: [mark(0, 'clean A', 'green', 'bottom')] }),
    guard: guard({ sub: 'edge + Valkey ACL' }),
    origin: origin({ sub: 'auth tenant_id', tags: [tag('canonical host', 'green')] }),
    vkZone: vkZone(),
    valkey: valkey({ sub: 'Valkey 9.2 ACL', tags: [tag('ACL SETROLE', 'green')] }),
    vkLog: vkLog(['TA', 'TB'], {
      marks: [mark(0, 'ten:a', 'teal', 'bottom'), mark(1, 'ten:b', 'orange', 'bottom')],
    }),
    info: info('Defense-in-depth cache security', [
      '+ Edge:   strip X-Fwd-Host + align path parser',
      '+ Routes: /account/* Cache-Control: private, no-store',
      '+ Keys:   tenant:<id>:product:A from verified auth',
      '+ Engine: Valkey 9.2 ACL SETROLE ~tenant:<id>:*',
    ]),
  },
  {
    ...baseLinks({ cdnToOrig: { label: 'pass' }, origToVk: { label: 'scoped' } }),
    tb: tenantBLink(),
    ...guardHttpLinks({ gCdn: { label: 'strip+norm' }, gOrig: { label: 'no-store' } }),
    ...guardVkLinks(),
  },
  [
    { path: ['req'], kind: 'query', bounce: true, back: 'http', rate: 2.2 },
    { path: ['req', 'cdnToOrig', 'origToVk'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
    { path: ['tb', 'cdnToOrig', 'origToVk'], kind: 'query', bounce: true, back: 'ack', rate: 0.9 },
  ],
);

export default {
  id: 'cache-security',
  title: 'Web Cache Poisoning, Cache Deception & Tenant Isolation',
  summary: 'Stop unkeyed-header cache poisoning, path-mismatch cache deception, and cross-tenant key leaks.',
  minutes: 11,
  level: 'intermediate',
  // Deliberate: edgeLog clears earlier scenario entries when transitioning from
  // Vary shards (Step 5) to Cache Deception (Step 6) and to Tenant Isolation (Step 8).
  checks: { ignore: ['continuity@step 6', 'continuity@step 8'] },
  metrics: [
    { key: 'poisonedResp', label: 'Poisoned replies', unit: '/min', better: 'lower' },
    { key: 'piiLeaked', label: 'Private leaks', unit: '/min', better: 'lower' },
    { key: 'keyedInputs', label: 'Keyed inputs' },
    { key: 'aclIsolated', label: 'Tenant ACL' },
  ],
  legend: [
    ['query', 'HTTP / cache request'],
    'http',
    ['ack', 'Valkey reply'],
    ['record', 'cache write'],
    'inval',
    ['fail', 'poison / leak / deny'],
  ],
  goals: [
    { text: 'Why unkeyed inputs let probes test reflection safely with a cache buster', step: 2 },
    { text: 'How web cache poisoning spreads XSS to every shopper', step: 3 },
    { text: 'Stripping untrusted headers at the edge and why Vary alone is fragile', step: 4 },
    { text: 'How path discrepancies cause web cache deception on .css URLs', step: 6 },
    { text: 'Blocking deception with private, no-store, and aligned path normalization', step: 7 },
    { text: 'Isolating tenants with prefixes and Valkey 9.2 ACL SETROLE', step: 10 },
  ],
  quiz: [
    {
      q: 'Attacker tests <code>/products/A?cb=9</code> with <code>X-Forwarded-Host: evil.example</code> and sees <code>&lt;script src="//evil.example/a.js"&gt;</code> cached by CDN Edge. What happens next if they send the same header to <code>/products/A</code> without <code>?cb=9</code>?',
      options: [
        'CDN Edge ignores the header and keys the XSS copy under a private user shard',
        'Product page caches the script tag only for browsers carrying the same header',
        'On a miss, CDN Edge caches the poisoned HTML and serves XSS to all shoppers',
        'CDN Edge strips X-Forwarded-Host automatically once ?cb=9 leaves the URL path',
      ],
      answer: 2,
      why: 'Once the probe confirms that <code>X-Forwarded-Host</code> is unkeyed and reflected, dropping <code>?cb=9</code> writes the poisoned HTML under the main <code>/products/A</code> cache key. CDN Edge then serves the XSS script to every shopper as a fast cache hit.',
    },
    {
      q: 'To stop <code>X-Forwarded-Host</code> poisoning on <code>/products/A</code>, a developer adds <code>Vary: X-Forwarded-Host</code> on Product page instead of stripping the header at the edge. Why is this risky?',
      options: [
        'Vary reveals internal headers in responses and fails when proxies alter them',
        'Vary disables all HTTP caching on /products/A and forces 304 checks per read',
        'Vary causes browsers to block scripts from any domain including your own CDN',
        'Vary merges all X-Forwarded-Host values into one shared slot inside CDN Edge',
      ],
      answer: 0,
      why: 'Sending <code>Vary</code> in public responses advertises which internal headers the origin trusts. Worse, intermediate proxies normalize or forward headers differently than the CDN cache key parser, leaving room for key fragmentation or mismatched variants.',
    },
    {
      q: 'A signed-in shopper clicks <code>/account/orders;x.css</code>. Product page ignores <code>;x.css</code> and returns their private order list, while CDN Edge caches it publicly because the URL ends in <code>.css</code>. Which combined fix prevents this?',
      options: [
        'Add Vary: User-Agent on /account/orders and increase the edge CSS TTL to 1 day',
        'Keep extension caching on *.css and append a random ?cb= token on login forms',
        'Set Cache-Control: no-cache on /account/* and leave semicolon rules unaligned',
        'Enforce private, no-store, stop caching by extension, and align path parsing',
      ],
      answer: 3,
      why: 'Three defenses work together: never infer cacheability from URL extensions alone, enforce <code>Cache-Control: private, no-store</code> on authenticated routes, and align path normalization (such as semicolon handling) between edge and origin. <code>no-cache</code> still permits storage.',
    },
    {
      q: 'Product page prefixes keys as <code>tenant:&lt;id&gt;:product:A</code>, deriving <code>tenant_id</code> from the verified JWT. Why should you also configure Valkey 9.2 <code>ACL SETROLE</code> with <code>~tenant:a:*</code> for Tenant A’s service account?',
      options: [
        'Key prefixes alone cannot avoid CRC16 slot collisions across cluster shards',
        'Engine ACLs block compromised services from reading or editing another prefix',
        'ACL SETROLE auto-encrypts cached payloads so Tenant B cannot parse the JSON',
        'Valkey rejects colon-separated key prefixes unless a matching role is defined',
      ],
      answer: 1,
      why: 'Application-level prefixes only hold while code obeys the wrapper. Defining <code>~tenant:a:*</code> in Valkey 9.2 <code>ACL SETROLE</code> enforces namespace isolation inside the cache engine itself, blocking any compromised client from accessing another tenant’s keys.',
    },
  ],
  steps: [
    {
      short: 'Baseline',
      chapter: 'setup',
      title: 'CDN Edge caches public pages and passes private routes through',
      body: [
        'Shoppers browse the store through CDN Edge, which caches public catalog pages like <code>/products/A</code> at 900 req/min (illustrative traffic; HTTP and Valkey rules are exact).',
        'CDN Edge computes its key from the URL path and query string. Private endpoints like <code>/account/orders</code> bypass the edge to Product page, which reads <code>product:A</code> from Valkey L2.',
      ],
      callout: {
        kind: 'tip',
        text: 'Request rates and leak counts here are illustrative; header parsing rules and Valkey 9.2.2 ACL behavior were verified directly.',
      },
      metrics: {
        poisonedResp: 0,
        piiLeaked: 0,
        keyedInputs: 'path + query',
        aclIsolated: 'none',
      },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('clean replies', 'green')] }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'caches /A' }),
          edgeLog: edgeLog(['A'], { marks: [mark(0, '/products/A', 'teal', 'bottom')] }),
          origin: origin(),
          vkZone: vkZone(),
          valkey: valkey(),
          vkLog: vkLog(['A'], { marks: [mark(0, 'product:A', 'teal', 'bottom')] }),
          info: info('Baseline cache key & routing', [
            '  CDN cache key:   path + query',
            '  /products/A:     public, cached at edge',
            '  /account/orders: bypass CDN → Product page',
            '  Valkey L2 key:   product:A',
          ]),
        },
        baseLinks({ cdnToOrig: { label: 'miss/pass' } }),
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'http', rate: 2.2 },
          { path: ['req', 'cdnToOrig', 'origToVk'], kind: 'query', bounce: true, back: 'ack', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Unkeyed hdr',
      chapter: 'problem',
      title: 'Unkeyed X-Forwarded-Host lets a probe test XSS safely',
      body: [
        'A <span class="term">cache key</span> is the set of request fields a cache hashes to index a stored entry. Any field the origin reads that the cache ignores is an <span class="term">unkeyed input</span>.',
        'Attacker sends <code>GET /products/A?cb=1</code> with <code>X-Forwarded-Host: evil.example</code>. A <span class="term">cache buster</span> is a throwaway parameter that forces a separate key, isolating probes from live users. Product page reflects the evil host into an injected <code>&lt;script src&gt;</code> (XSS), keeping poisoned replies at 0/min.',
      ],
      changes: [
        '+ Attacker probes /products/A?cb=1 with X-Forwarded-Host',
        '+ edge cache stores isolated probe entry A*',
        '~ Keyed inputs flagged as warning (ignores forwarding headers)',
      ],
      metrics: {
        poisonedResp: 0,
        piiLeaked: 0,
        keyedInputs: { v: 'path + query', tone: 'warn' },
        aclIsolated: 'none',
      },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('still clean A', 'green')] }),
          attacker: attacker({ sub: 'probe ?cb=1', tags: [tag('X-Fwd-Host', 'red')] }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'unkeyed hdr' }),
          edgeLog: edgeLog(['A', 'A*'], {
            cells: { 1: 'hot' },
            marks: [mark(0, 'A', 'teal', 'bottom'), mark(1, '?cb=1', 'red', 'bottom')],
          }),
          origin: origin({ sub: 'reflects hdr!' }),
          vkZone: vkZone(),
          valkey: valkey(),
          vkLog: vkLog(['A'], { marks: [mark(0, 'product:A', 'teal', 'bottom')] }),
          info: info('Probe using unkeyed input + cache buster', [
            '> GET /products/A?cb=1',
            '> X-Forwarded-Host: evil.example',
            '! Origin emits: <script src="//evil.example/a.js">',
            '# ?cb=1 keeps real /products/A untouched (0 XSS)',
          ]),
        },
        {
          ...baseLinks({ cdnToOrig: { label: 'X-Fwd-H', tone: 'red' } }),
          atk: atkLink({ label: '?cb=1', tone: 'red' }),
        },
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'http', rate: 2.0 },
          { path: ['atk', 'cdnToOrig'], kind: 'query', bounce: true, back: 'fail', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Poisoning!',
      chapter: 'problem',
      title: 'Web cache poisoning serves XSS to all 900 shoppers/min',
      body: [
        '<span class="term">Web cache poisoning</span> stores an attacker-crafted harmful payload inside a shared cache so ordinary users receive it as a hit.',
        'Attacker drops <code>?cb=1</code> and sends <code>X-Forwarded-Host: evil.example</code> to <code>/products/A</code> as its TTL expires. CDN Edge caches the tainted HTML under the shared key, turning one request into 900 poisoned replies/min.',
      ],
      callout: {
        kind: 'warn',
        text: 'One poisoned miss scales across the entire CDN: every subsequent shopper loads the attacker script from edge memory at full hit speed.',
      },
      changes: [
        '~ Attacker drops ?cb=1 and poisons shared /products/A slot A',
        '~ Poisoned replies 0 → 900/min across Shoppers',
      ],
      metrics: {
        poisonedResp: { v: 900, tone: 'bad' },
        piiLeaked: 0,
        keyedInputs: { v: 'path + query', tone: 'bad' },
        aclIsolated: 'none',
      },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('900/min XSS!', 'red')] }),
          attacker: attacker({ sub: '1 miss on /A', tags: [tag('drops ?cb=1', 'red')] }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'poisoned /A', tags: [tag('XSS cached!', 'red')] }),
          edgeLog: edgeLog(['A', 'A*'], {
            cells: { 0: 'hot', 1: 'dim' },
            marks: [mark(0, 'XSS!', 'red', 'bottom'), mark(1, '?cb=1', 'slate', 'bottom')],
          }),
          origin: origin({ sub: 'evil script' }),
          vkZone: vkZone(),
          valkey: valkey(),
          vkLog: vkLog(['A'], { marks: [mark(0, 'product:A', 'teal', 'bottom')] }),
          info: info('Web cache poisoning active on /products/A', [
            '! Attacker: GET /products/A + X-Forwarded-Host',
            '! CDN caches <script src="//evil.example/a.js">',
            '! Shoppers hit /products/A → 900 XSS replies/min',
            '! Attacker stops sending; CDN keeps serving XSS',
          ]),
        },
        {
          ...baseLinks({ req: { label: '900 XSS', tone: 'red' }, cdnToOrig: { label: 'poisoned', tone: 'red' } }),
          atk: atkLink({ label: 'GET /A', tone: 'red' }),
        },
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'fail', rate: 3.0 },
          { path: ['atk', 'cdnToOrig'], kind: 'fail', bounce: true, back: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Strip header',
      chapter: 'solution',
      title: 'Strip untrusted forwarding headers and purge the poisoned entry',
      body: [
        'Guard / ACL enforces edge header hygiene: CDN Edge strips untrusted forwarding headers like <code>X-Forwarded-Host</code> and <code>X-Host</code> before forwarding misses upstream.',
        'Product page also pins asset links to a configured canonical host instead of reading request headers. Purging the tainted entry restores clean HTML, dropping poisoned replies from 900 to 0/min.',
      ],
      changes: [
        '+ Guard / ACL strips untrusted forwarding headers at CDN Edge',
        '~ Poisoned /products/A purged and refreshed cleanly',
        '~ Poisoned replies 900 → 0/min',
        '~ Keyed inputs hardened to path + q (stripped)',
      ],
      metrics: {
        poisonedResp: { v: 0, tone: 'good' },
        piiLeaked: 0,
        keyedInputs: { v: 'path+q (strip)', tone: 'good' },
        aclIsolated: 'none',
      },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('clean /A', 'green')] }),
          attacker: attacker({ tone: 'slate', state: 'dim', sub: 'hdr stripped' }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'strips hdrs', tags: [tag('purged clean', 'green')] }),
          edgeLog: edgeLog(['A', 'A*'], {
            cells: { 1: 'gone' },
            marks: [mark(0, 'clean A', 'green', 'bottom')],
          }),
          guard: guard({ sub: 'strip untrusted' }),
          origin: origin({ sub: 'canonical host', tags: [tag('ignores fwd', 'green')] }),
          vkZone: vkZone(),
          valkey: valkey(),
          vkLog: vkLog(['A'], { marks: [mark(0, 'product:A', 'teal', 'bottom')] }),
          info: info('Header stripping + canonical host fix', [
            '+ Edge strips: X-Forwarded-Host, X-Host',
            '+ Edge purges poisoned /products/A entry',
            '+ Origin uses static canonical_host config',
            '+ Poisoned replies: 900 → 0/min',
          ]),
        },
        {
          ...baseLinks({ cdnToOrig: { label: 'clean' } }),
          atk: atkLink({ label: 'stripped', style: 'dashed', tone: 'slate' }),
          ...guardHttpLinks({ gCdn: { label: 'strip hdr' }, gOrig: { label: 'pin host' } }),
        },
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'http', rate: 2.2 },
          { path: ['gCdn'], kind: 'inval', rate: 0.7 },
          { path: ['atk'], kind: 'query', bounce: true, back: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Vary trap',
      chapter: 'tradeoff',
      title: 'Why Vary alone exposes origin inputs and fails across proxies',
      body: [
        'Some teams try keying the header instead by emitting <code>Vary: X-Forwarded-Host</code> from Product page without stripping untrusted inputs.',
        'That backfires: <code>Vary</code> advertises which headers the app trusts, while proxies normalize or drop forwarding headers inconsistently. Arbitrary values also shard edge RAM across redundant copies, so never rely on <code>Vary</code> alone.',
      ],
      callout: {
        kind: 'insight',
        text: 'Only key headers your edge explicitly normalizes and allowlists. Strip every untrusted forwarding header before it reaches application code.',
      },
      changes: [
        '~ Product page illustrates Vary: X-Forwarded-Host pitfall',
        '~ Edge cache shows shard churn from arbitrary attacker headers',
        '~ Keyed inputs marked Vary (fragile)',
      ],
      metrics: {
        poisonedResp: 0,
        piiLeaked: 0,
        keyedInputs: { v: 'Vary (fragile)', tone: 'warn' },
        aclIsolated: 'none',
      },
      scene: scene(
        {
          shoppers: shoppers({ tags: [tag('cache churn', 'amber')] }),
          attacker: attacker({ tone: 'slate', state: 'dim', sub: 'reads Vary' }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'Vary churn', tags: [tag('Vary exposed!', 'amber')] }),
          edgeLog: edgeLog(['A', 'A*', 'A1'], {
            cells: { 1: 'gone', 2: 'dim' },
            marks: [mark(0, 'A', 'teal', 'bottom'), mark(2, 'shards', 'amber', 'bottom')],
          }),
          guard: guard({ sub: 'avoid Vary-only' }),
          origin: origin({ sub: 'Vary: X-Fwd-H', tags: [tag('leaks inputs', 'amber')] }),
          vkZone: vkZone(),
          valkey: valkey(),
          vkLog: vkLog(['A'], { marks: [mark(0, 'product:A', 'teal', 'bottom')] }),
          info: info('Limits of Vary for cache security', [
            '! Vary: X-Forwarded-Host leaks origin inputs',
            '! Proxies normalize/drop headers differently',
            '! Arbitrary values still shard edge RAM',
            '+ Keep edge strip + canonical host active',
          ]),
        },
        {
          ...baseLinks({ cdnToOrig: { label: 'Vary', tone: 'amber' } }),
          atk: atkLink({ label: 'probes', style: 'dashed', tone: 'slate' }),
          ...guardHttpLinks({ gCdn: { label: 'allowlist' }, gOrig: { label: 'no Vary' } }),
        },
        [
          { path: ['req'], kind: 'query', bounce: true, back: 'http', rate: 2.0 },
          { path: ['atk'], kind: 'query', bounce: true, back: 'http', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Deception',
      chapter: 'problem',
      title: 'Web cache deception tricks the CDN into saving private orders',
      body: [
        '<span class="term">Web cache deception</span> lures a signed-in user to a URL that the origin maps to private data while the CDN caches it as static content.',
        'Attacker links shoppers to <code>/account/orders;x.css</code> (or <code>/account/orders/x.css</code>). Product page ignores the suffix (after the <code>;</code> delimiter) and returns private orders without <code>no-store</code>. CDN Edge caches anything ending in <code>.css</code>, leaking 45 accounts/min.',
      ],
      callout: {
        kind: 'warn',
        text: 'Any path-parsing gap between edge and origin turns an innocent static-asset rule into a public PII leak.',
      },
      changes: [
        '− Guard / ACL stepped aside on extension-rule path',
        '~ Attacker lures signed-in Shoppers to /account/orders;x.css',
        '~ CDN Edge stores private orders P under *.css rule',
        '~ Private leaks 0 → 45/min',
        '~ Keyed inputs → path + .css ext',
      ],
      metrics: {
        poisonedResp: 0,
        piiLeaked: { v: 45, tone: 'bad' },
        keyedInputs: { v: 'path + .css ext', tone: 'bad' },
        aclIsolated: 'none',
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'signed-in 45/m', tags: [tag('clicks ;x.css', 'red')] }),
          attacker: attacker({ sub: 'reads PII hit', tags: [tag('gets ;x.css', 'red')] }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'caches *.css!', tags: [tag('PII public!', 'red')] }),
          edgeLog: edgeLog(['A', 'P'], {
            cells: { 1: 'hot' },
            marks: [mark(0, 'A', 'teal', 'bottom'), mark(1, 'orders!', 'red', 'bottom')],
          }),
          origin: origin({ sub: 'ignores ;x.css', tags: [tag('no no-store!', 'red')] }),
          vkZone: vkZone(),
          valkey: valkey(),
          vkLog: vkLog(['A'], { marks: [mark(0, 'product:A', 'teal', 'bottom')] }),
          info: info('Path-mapping discrepancy (cache deception)', [
            '  Victim:   GET /account/orders;x.css + Cookie',
            '! Origin:   parses /account/orders → private PII',
            '! CDN Edge: sees .css suffix → caches publicly!',
            '! Attacker: GET /account/orders;x.css → PII hit',
          ]),
        },
        {
          ...baseLinks({ req: { label: ';x.css', tone: 'red' }, cdnToOrig: { label: 'orders', tone: 'red' } }),
          atk: atkLink({ label: 'steal PII', tone: 'red' }),
        },
        [
          { path: ['req', 'cdnToOrig'], kind: 'query', bounce: true, back: 'fail', rate: 1.6 },
          { path: ['atk'], kind: 'query', bounce: true, back: 'fail', rate: 2.2 },
        ],
      ),
    },
    {
      short: 'Fix deception',
      chapter: 'solution',
      title: 'Never cache by extension; enforce private, no-store and path parity',
      body: [
        'Guard / ACL stops web cache deception with three rules. First, never infer cacheability from a URL extension like <code>.css</code>: require explicit <code>Cache-Control</code> and matching <code>Content-Type</code>.',
        'Second, send <code>Cache-Control: private, no-store</code> on all authenticated routes. Third, align path normalization (including <code>;</code> delimiters) across edge and origin, cutting private leaks from 45 to 0/min.',
      ],
      changes: [
        '+ Guard / ACL enforces private, no-store + path normalization',
        '~ Leaked orders slot P purged from edge cache',
        '~ Private leaks 45 → 0/min',
        '~ Keyed inputs hardened to norm path + policy',
      ],
      metrics: {
        poisonedResp: 0,
        piiLeaked: { v: 0, tone: 'good' },
        keyedInputs: { v: 'norm path + policy', tone: 'good' },
        aclIsolated: 'none',
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'signed-in safe', tags: [tag('/account safe', 'green')] }),
          attacker: attacker({ tone: 'slate', state: 'dim', sub: '401 uncached' }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'no ext rules', tags: [tag('no-store /acct', 'green')] }),
          edgeLog: edgeLog(['A', 'P'], {
            cells: { 1: 'gone' },
            marks: [mark(0, 'A', 'teal', 'bottom'), mark(1, 'purged', 'green', 'bottom')],
          }),
          guard: guard({ sub: 'norm + no-store' }),
          origin: origin({ sub: 'strict router', tags: [tag('no-store', 'green')] }),
          vkZone: vkZone(),
          valkey: valkey(),
          vkLog: vkLog(['A'], { marks: [mark(0, 'product:A', 'teal', 'bottom')] }),
          info: info('Stopping web cache deception', [
            '+ Never cache solely on .css / .js URL suffix',
            '+ /account/*: Cache-Control: private, no-store',
            '+ Align edge & origin path parsing (reject ;)',
            '+ Private leaks: 45 → 0/min',
          ]),
        },
        {
          ...baseLinks({ cdnToOrig: { label: 'pass /acct' } }),
          atk: atkLink({ label: '401/404', style: 'dashed', tone: 'slate' }),
          ...guardHttpLinks({ gCdn: { label: 'path norm' }, gOrig: { label: 'no-store' } }),
        },
        [
          { path: ['req', 'cdnToOrig'], kind: 'query', bounce: true, back: 'http', rate: 2.0 },
          { path: ['gCdn'], kind: 'inval', rate: 0.7 },
          { path: ['atk'], kind: 'query', bounce: true, back: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Tenant leak',
      chapter: 'problem',
      title: 'Missing tenant_id in Valkey L2 leaks Tenant B data to Tenant A',
      body: [
        'Behind CDN Edge, two enterprise customers share Product page and Valkey L2. Tenant B writes its confidential B2B discount into key <code>product:A</code>.',
        'Product page omits <code>tenant_id</code> from the cache key. Tenant A shoppers hitting Valkey L2 then receive Tenant B’s private contract pricing at 120 leaks/min.',
      ],
      changes: [
        '− Attacker and Guard / ACL removed from Valkey collision focus',
        '+ Tenant B writes confidential pricing under shared key product:A',
        '~ Valkey L2 slot A marked cross-tenant collision',
        '~ Private leaks 0 → 120/min, Tenant ACL → collision!',
      ],
      metrics: {
        poisonedResp: 0,
        piiLeaked: { v: 120, tone: 'bad' },
        keyedInputs: { v: 'norm path + policy', tone: 'warn' },
        aclIsolated: { v: 'collision!', tone: 'bad' },
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'Tenant A', tags: [tag('sees B price!', 'red')] }),
          tenantB: tenantB({ tags: [tag('sets product:A', 'amber')] }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'passes API' }),
          edgeLog: edgeLog(['A'], { marks: [mark(0, 'public A', 'teal', 'bottom')] }),
          origin: origin({ sub: 'no tenant_id!', tags: [tag('key: product:A', 'red')] }),
          vkZone: vkZone(),
          valkey: valkey({ sub: 'no isolation', tags: [tag('tenant leak!', 'red')] }),
          vkLog: vkLog(['A'], {
            cells: { 0: 'hot' },
            marks: [mark(0, 'B leaked!', 'red', 'bottom')],
          }),
          info: info('Multi-tenant key collision in Valkey L2', [
            '  1. Tenant B writes key: product:A ($12 B2B)',
            '! 2. Tenant A reads key:  product:A → HIT!',
            '! Tenant A sees Tenant B confidential catalog',
            '! Cause: missing tenant_id in Valkey key',
          ]),
        },
        {
          ...baseLinks({ cdnToOrig: { label: 'pass API' }, origToVk: { label: 'prod:A', tone: 'red' } }),
          tb: tenantBLink({ label: 'Tenant B' }),
        },
        [
          { path: ['req', 'cdnToOrig', 'origToVk'], kind: 'query', bounce: true, back: 'fail', rate: 2.2 },
          { path: ['tb', 'cdnToOrig', 'origToVk'], kind: 'record', bounce: true, back: 'ack', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Tenant prefix',
      chapter: 'solution',
      title: 'Mandatory tenant:&lt;id&gt;: prefixes separate keys in Valkey L2',
      body: [
        'Product page prepends a <span class="term">tenant prefix</span>, a per-customer namespace derived from the verified auth token rather than user headers: <code>tenant:a:product:A</code> vs <code>tenant:b:product:A</code>.',
        'Deleting the old unprefixed <code>product:A</code> key removes the overlap. Tenant A and Tenant B hit isolated namespaces, dropping private leaks from 120 to 0/min.',
      ],
      callout: {
        kind: 'tip',
        text: 'Derive <code>tenant_id</code> strictly from a server-verified JWT claim or mTLS identity, never from a client-supplied query string or header.',
      },
      changes: [
        '+ Valkey L2 separates keys into TA (tenant:a) and TB (tenant:b)',
        '~ Unprefixed product:A invalidated',
        '~ Private leaks 120 → 0/min',
        '~ Keyed inputs → path+q+tenant_id, Tenant ACL → app prefix only',
      ],
      metrics: {
        poisonedResp: 0,
        piiLeaked: { v: 0, tone: 'good' },
        keyedInputs: { v: 'path+q+tenant_id', tone: 'good' },
        aclIsolated: { v: 'app prefix only', tone: 'warn' },
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'Tenant A', tags: [tag('own catalog', 'green')] }),
          tenantB: tenantB({ tags: [tag('tenant:b:*', 'green')] }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'passes API' }),
          edgeLog: edgeLog(['A'], { marks: [mark(0, 'public A', 'teal', 'bottom')] }),
          origin: origin({ sub: 'JWT tenant_id', tags: [tag('key prefixed', 'green')] }),
          vkZone: vkZone(),
          valkey: valkey({ sub: 'prefixed keys' }),
          vkLog: vkLog(['TA', 'TB'], {
            marks: [mark(0, 'ten:a', 'teal', 'bottom'), mark(1, 'ten:b', 'orange', 'bottom')],
          }),
          info: info('Server-verified tenant key prefixing', [
            '+ Tenant A → GET tenant:a:product:A',
            '+ Tenant B → GET tenant:b:product:A',
            '+ Old unprefixed product:A deleted',
            '! Risk: buggy service could still read tenant:b:*',
          ]),
        },
        {
          ...baseLinks({ cdnToOrig: { label: 'JWT auth' }, origToVk: { label: 'prefixed' } }),
          tb: tenantBLink(),
        },
        [
          { path: ['req', 'cdnToOrig', 'origToVk'], kind: 'query', bounce: true, back: 'ack', rate: 1.8 },
          { path: ['tb', 'cdnToOrig', 'origToVk'], kind: 'query', bounce: true, back: 'ack', rate: 1.2 },
          { path: ['origToVk'], kind: 'inval', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Valkey ACLs',
      chapter: 'technique',
      title: 'Valkey 9.2 ACL SETROLE enforces tenant isolation in the engine',
      body: [
        'App-level prefixes fail if a compromised worker bypasses its client wrapper. Add a <span class="term">key-pattern ACL</span>, an Access Control List glob scoping allowed keys inside Valkey L2, to block cross-tenant reads.',
        'In Valkey 9.2+, <code>ACL SETROLE</code> defines reusable roles like <code>~tenant:a:*</code> (assigned via <code>role=tenant-a</code>; Redis 8 uses per-user <code>ACL SETUSER</code>). Compromised <code>svc-a</code> reading <code>tenant:b:product:A</code> is blocked.',
      ],
      changes: [
        '− Tenant B removed from view',
        '+ Attacker probes with stolen svc-a credential',
        '+ Guard / ACL applies Valkey 9.2 ACL SETROLE ~tenant:a:*',
        '~ Cross-tenant GET tenant:b:product:A denied by Valkey L2',
        '~ Tenant ACL → ~tenant:&lt;id&gt;:*',
      ],
      metrics: {
        poisonedResp: 0,
        piiLeaked: 0,
        keyedInputs: 'path+q+tenant_id',
        aclIsolated: { v: '~tenant:<id>:*', tone: 'good' },
      },
      scene: scene(
        {
          shoppers: shoppers({ sub: 'Tenant A svc-a', tags: [tag('~tenant:a:*', 'green')] }),
          attacker: attacker({ sub: 'stolen svc-a', tags: [tag('ACL denied!', 'green')] }),
          cdnZone: cdnZone(),
          cdn: cdn({ sub: 'passes API' }),
          edgeLog: edgeLog(['A'], { marks: [mark(0, 'public A', 'teal', 'bottom')] }),
          guard: guard({ sub: 'ACL SETROLE' }),
          origin: origin({ sub: 'role=tenant-a' }),
          vkZone: vkZone(),
          valkey: valkey({ sub: 'Valkey 9.2 ACL', tags: [tag('blocks tenant:b', 'green')] }),
          vkLog: vkLog(['TA', 'TB'], {
            marks: [mark(0, 'allow', 'green', 'bottom'), mark(1, 'deny', 'amber', 'bottom')],
          }),
          info: info('Valkey 9.2.2 verified role isolation', [
            '+ ACL SETROLE tenant-a +@read +@write -@dangerous ~tenant:a:*',
            '+ ACL SETUSER svc-a on >... role=tenant-a',
            '+ ACL DRYRUN svc-a GET tenant:a:product:A → OK',
            '! (as svc-a) GET tenant:b:product:A → NOPERM',
          ]),
        },
        {
          ...baseLinks({ cdnToOrig: { label: 'svc-a' }, origToVk: { label: 'ACL', tone: 'amber' } }),
          atk: atkLink({ label: 'tenant:b', style: 'dashed', tone: 'red' }),
          ...guardHttpLinks({ gCdn: { label: 'strip+norm' }, gOrig: { label: 'auth ctx' } }),
          ...guardVkLinks(),
        },
        [
          { path: ['req', 'cdnToOrig', 'origToVk'], kind: 'query', bounce: true, back: 'ack', rate: 1.8 },
          { path: ['atk', 'cdnToOrig', 'origToVk'], kind: 'fail', bounce: true, back: 'fail', rate: 1.2 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Lock down cache keys, paths, and tenant ACLs together',
      body: [
        '<ul class="takeaways"><li><b>Web cache poisoning:</b> unkeyed inputs like <code>X-Forwarded-Host</code> let attackers inject XSS into shared entries. Strip untrusted headers at the edge and pin canonical hosts.</li><li><b>Limits of <code>Vary</code>:</b> <code>Vary</code> reveals which internal headers the origin reads and breaks if intermediate proxies normalize headers differently.</li><li><b>Web cache deception:</b> path discrepancies like <code>/account/orders;x.css</code> fool extension-based CDNs into caching private PII. Enforce <code>Cache-Control: private, no-store</code> and align path parsing.</li><li><b>Tenant key prefixes:</b> build keys like <code>tenant:&lt;id&gt;:product:A</code> strictly from server-verified auth tokens, never client inputs.</li><li><b>Engine-level ACLs:</b> use Valkey 9.2 <code>ACL SETROLE</code> (<code>~tenant:a:*</code>) so compromised services cannot cross tenant namespaces.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Observability, Hot-Key Detection &amp; Safe Warming</b>. Monitor segmented hit rates without blind spots, find hot keys safely without <code>KEYS *</code>, and warm clusters before cutover.',
      },
      changes: [
        '− Attacker removed from view',
        '+ Tenant B isolated traffic restored',
        '~ Hardened steady state across edge and Valkey L2',
      ],
      metrics: {
        poisonedResp: 0,
        piiLeaked: 0,
        keyedInputs: 'path+q+tenant_id',
        aclIsolated: '~tenant:<id>:*',
      },
      scene: settledScene,
    },
  ],
};
