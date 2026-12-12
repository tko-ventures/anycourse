import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast helpers: fixed icons and tones across the UCP course (notes/ucp/plan.md).
const maya = (o = {}) => box(110, 118, 'Maya', { icon: 'user', tone: 'slate', sub: 'shopper', ...o });
const compass = (o = {}) => box(110, 245, 'Compass', { icon: 'mail', tone: 'blue', sub: '0 API sessions', ...o });
const surface = (o = {}) => zone(110, 180, 196, 250, 'Email / Chat', { tone: 'blue', ...o });
const hearth = (o = {}) => box(695, 245, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'web cart / checkout', ...o });

export default {
  id: 'permalink-handoff',
  title: 'Stateless Handoffs: continue_url & Permalinks',
  summary: 'Zero-session permalinks, compact item paths, query rules, 303 redirects, and session-bound continue_url.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'rtts', label: 'Pre-session RTTs', better: 'lower' },
    { key: 'state', label: 'Handoff state' },
    { key: 'items', label: 'Preserved items' },
    { key: 'fallback', label: 'Fallback mode' },
  ],
  legend: ['ucp', 'profile', 'fail', 'sig'],
  goals: [
    { text: 'Why ad-hoc deep links break across storefronts', step: 2 },
    { text: 'How dev.ucp.shopping.permalink advertises a browser endpoint', step: 3 },
    { text: 'How compact item paths encode variants without percent-encoding', step: 4 },
    { text: 'How continue_to and JSON Pointer queries steer checkout', step: 5 },
    { text: 'How GET / and no-slash query params partition cleanly', step: 6 },
    { text: 'When to use session-bound continue_url instead of a permalink', step: 8 },
  ],
  quiz: [
    {
      q: 'Hearth &amp; Roam identifies a copper kettle variant as <code>gid://hr/Var/42</code>. How must Compass encode quantity 1 in a <code>dev.ucp.shopping.permalink</code> URL?',
      options: [
        'Percent-encode the slashes as /buy/gid%3A%2F%2Fhr%2FVar%2F42:1 so standard URL parsers decode it',
        'Encode it with a ~ prefix and unpadded base64url as /buy/~Z2lkOi8vaHIvVmFyLzQy:1',
        'Pass it only in the query string as /buy?item_id=gid://hr/Var/42&amp;quantity=1',
        'Prefix the quantity with a zero as /buy/gid-hr-Var-42:01 so path segments avoid colons',
      ],
      answer: 1,
      why: 'Identifiers with slashes, colons, or other characters outside <code>[A-Za-z0-9._-]+</code> must use <code>~</code> plus unpadded base64url of the UTF-8 ID. Percent-encoding slashes as <code>%2F</code> can cause proxies and routers to reject or normalize the path before Hearth &amp; Roam resolves it.',
    },
    {
      q: 'Maya clicks <code>/buy/kettle_01:1?continue_to=//evil.example&amp;line_items/0/quantity=5&amp;color=copper</code>. How should Hearth &amp; Roam handle these inputs?',
      options: [
        'Redirect to //evil.example with quantity 5 and inject color=copper into the UCP checkout object',
        'Return HTTP 301 Permanent Redirect to /cart after overwriting quantity to 5 from the query string',
        'Strip color=copper as an unknown UCP field and honor continue_to=//evil.example after decoding',
        'Keep quantity 1 from the path, reject the unsafe continue_to to use default, and pass color=copper on 303',
      ],
      answer: 3,
      why: 'The compact item path is authoritative over query overrides like <code>line_items/0/quantity=5</code>, and <code>continue_to</code> must be a single-slash root-relative path on the same origin (never <code>//</code>). Non-UCP parameters such as <code>color=copper</code> pass through on the <code>303 See Other</code> redirect by default.',
    },
    {
      q: 'Compass builds a context-only link <code>/buy?buyer/email=maya@hr.example&amp;access_token=sec&amp;utm_medium=sms</code>. After initializing state, what must Hearth &amp; Roam emit?',
      options: [
        '303 See Other with Cache-Control: no-store, Referrer-Policy: no-referrer, utm_medium=sms kept, and email and token stripped',
        '308 Permanent Redirect with the raw UCP checkout JSON body and access_token forwarded to preserve login',
        '200 OK returning the initialized Cart JSON payload directly so the browser renders checkout without redirecting',
        '303 See Other forwarding buyer/email and access_token in Location so analytics scripts read both',
      ],
      answer: 0,
      why: 'Permalinks resolve via <code>303 See Other</code> with <code>Cache-Control: no-store</code> and <code>Referrer-Policy: no-referrer</code> (never <code>301</code> or <code>308</code> or raw JSON). UCP fields are consumed server-side, sensitive tokens must be stripped, and harmless non-UCP parameters like <code>utm_medium</code> pass through.',
    },
    {
      q: 'Compass starts a REST checkout session and adds Maya’s kettle, beans, and shipping address, then Hearth &amp; Roam returns <code>requires_escalation</code> with a <code>continue_url</code>. How does that differ from a permalink?',
      options: [
        'Both are stateless 0-RTT links built by Compass from /.well-known/ucp before any server checkout exists',
        'A permalink holds live server inventory before Maya clicks, whereas continue_url discards the REST session',
        'The continue_url comes from Hearth &amp; Roam after an API call and resumes the saved server session, unlike a cold 0-RTT permalink',
        'A continue_url always uses GET /{items} compact syntax, whereas a permalink only handles 422 version_unsupported',
      ],
      answer: 2,
      why: 'A <code>dev.ucp.shopping.permalink</code> link is constructed statically by the Platform in 0 pre-session RTTs with no server hold until click. By contrast, <code>continue_url</code> is emitted by the Business after an API request to resume an existing checkout session or recover gracefully from negotiation failures.',
    },
  ],
  steps: [
    {
      short: 'Light surface',
      chapter: 'setup',
      title: 'Compass wants a zero-session web handoff for Maya',
      body: [
        'Maya spots Hearth &amp; Roam’s $65 Pour-Over Kettle and $18 Whole-Bean Coffee inside a Compass email digest. She clicks to buy on the merchant’s site.',
        'Compass has no Embedded Protocol iframe host here and wants 0 pre-session API calls. Spinning up a REST or MCP checkout session before Maya even clicks wastes server state.',
        'Compass needs one clickable link that carries Maya’s items straight to Hearth &amp; Roam’s cart or checkout.',
      ],
      callout: {
        kind: 'insight',
        text: 'Email digests, SMS alerts, and lightweight chat cards need a static URL, not a live API session.',
      },
      metrics: { rtts: 0, state: 'unlinked', items: '2 queued', fallback: 'none' },
      scene: scene(
        {
          surface: surface(),
          maya: maya(),
          compass: compass(),
          hearth: hearth(),
          needPanel: panel(460, 405, 'What Compass needs to hand off', [
            '> Kettle x1 + Beans x2',
            '> Promo code + attribution',
            '> Target: cart or checkout',
            '# 0 pre-session API calls',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'tap card', fromSide: 'b', toSide: 't', tone: 'slate' }),
          handoff: link('compass', 'hearth', { label: 'direct GET URL?', style: 'dashed', tone: 'blue' }),
        },
        [{ path: ['pick', 'handoff'], kind: 'profile', rate: 0.8 }],
      ),
    },
    {
      short: 'Brittle links',
      chapter: 'problem',
      title: 'Ad-hoc deep links break across storefronts',
      body: [
        'Without a protocol, Compass guesses an unofficial storefront URL like <code>?addToCart=kettle&amp;qty=1</code> scraped from HTML forms.',
        'Hearth &amp; Roam uses different parameter names and rejects unrecognized product keys. Maya lands on a 404 page or an empty basket with 0 preserved items.',
        'Worse, every merchant invents custom flags for promo codes, destination views, and multi-item carts, bringing back N×M brittle integrations.',
      ],
      callout: {
        kind: 'warn',
        text: 'Scraped query hacks depend on internal storefront routes that change without notice and drop variants or discounts.',
      },
      changes: [
        '+ Broken Deep-Link Parser & Broken ad-hoc URL panel',
        '− What Compass needs to hand off panel',
        '~ Handoff state unlinked → broken',
        '~ Preserved items 2 queued → 0',
        '~ Fallback mode none → 404 / empty',
      ],
      metrics: { rtts: 0, state: { v: 'broken', tone: 'bad' }, items: { v: 0, tone: 'bad' }, fallback: { v: '404 / empty', tone: 'bad' } },
      scene: scene(
        {
          surface: surface(),
          maya: maya(),
          compass: compass({ tags: [tag('scraped URL', 'red')] }),
          badParser: box(405, 245, 'Broken Deep-Link Parser', { icon: 'alert', tone: 'red', state: 'hot', sub: '?addToCart=kettle' }),
          hearth: hearth({ sub: '0 items · empty cart', tags: [tag('404 / dropped', 'red')] }),
          probPanel: panel(460, 405, 'Broken ad-hoc URL', [
            '! ?addToCart=kettle&qty=1',
            '! Variant / SKU id ignored',
            '! Discount & destination lost',
            '! Preserved items: 0',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'tap link', fromSide: 'b', toSide: 't', tone: 'slate' }),
          tryDeep: link('compass', 'badParser', { label: 'ad-hoc query', tone: 'red' }),
          failH: link('badParser', 'hearth', { label: 'drops items', style: 'fail' }),
        },
        [
          { path: ['pick', 'tryDeep'], kind: 'fail', rate: 0.9 },
          { path: ['failH'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Discovery',
      chapter: 'solution',
      title: 'dev.ucp.shopping.permalink advertises a browser endpoint',
      body: [
        'Hearth &amp; Roam fixes ad-hoc links by advertising the <code>dev.ucp.shopping.permalink</code> capability in <code>/.well-known/ucp</code>, paired with <code>permalink.openapi.json</code>.',
        'A <span class="term">permalink</span> is a browser-addressable GET URL that initializes merchant shopping state from URL inputs and redirects the buyer to a storefront or checkout page.',
        'The capability’s <code>config.endpoint</code> gives an HTTPS base URL with no trailing slash, query, or fragment. Reading a cached profile lets Compass build links with 0 pre-session RTTs.',
      ],
      callout: {
        kind: 'insight',
        text: 'Because it is an HTTPS URL, native iOS Universal Links and Android App Links can also intercept it into Hearth &amp; Roam’s app.',
      },
      changes: [
        '+ /.well-known/ucp & Permalink capability config panel',
        '− Broken Deep-Link Parser & Broken ad-hoc URL panel',
        '~ Handoff state broken → endpoint ready',
        '~ Preserved items 0 → ready',
        '~ Fallback mode 404 / empty → 303 redirect',
      ],
      metrics: { rtts: 0, state: { v: 'endpoint ready', tone: 'good' }, items: 'ready', fallback: '303 redirect' },
      scene: scene(
        {
          surface: surface(),
          maya: maya(),
          compass: compass(),
          wellKnown: box(405, 118, '/.well-known/ucp', { icon: 'file', tone: 'teal', sub: 'dev.ucp.shopping.permalink' }),
          hearth: hearth({ sub: 'serves /buy' }),
          cfgPanel: panel(460, 405, 'Permalink capability config', [
            '> dev.ucp.shopping.permalink',
            '+ https://hearthandroam.example',
            '+   /buy (HTTPS, no trailing /)',
            '# no userinfo, query, #fragment',
            '# routes: GET / & GET /{items}',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'tap link', fromSide: 'b', toSide: 't', tone: 'slate' }),
          readProf: link('compass', 'wellKnown', { label: 'cached profile', fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.25, tone: 'teal', style: 'dashed', labelAt: 0.66 }),
          bindEp: link('wellKnown', 'hearth', { label: 'config.endpoint', fromSide: 'r', toSide: 't', style: 'dashed', tone: 'teal', labelAt: 0.38 }),
          getBuy: link('compass', 'hearth', { label: 'GET /buy/...', fromShift: 10, toShift: 10, tone: 'blue' }),
        },
        [
          { path: ['readProf'], kind: 'profile', rate: 0.6 },
          { path: ['pick', 'getBuy'], kind: 'profile', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Compact path',
      chapter: 'technique',
      title: 'Compact item paths encode variants without percent-encoding',
      body: [
        'Compass appends a <span class="term">compact item path</span>, a comma-separated list of <code>item_id_token:quantity</code> pairs after the endpoint, to initialize <code>line_items</code> without a JSON body.',
        'Quantities must be positive base-10 integers without leading zeros. Safe IDs matching <code>[A-Za-z0-9._-]+</code> pass directly as <code>kettle_01:1,beans_250g:2</code>.',
        'IDs with slashes or colons like <code>gid://hr/Var/42</code> must use a <code>~</code> prefix plus unpadded base64url (<code>~Z2lkOi8vaHIvVmFyLzQy:1</code>), never <code>%2F</code> percent-encoding that routers alter.',
      ],
      callout: {
        kind: 'tip',
        text: 'Use purchasable variant IDs from catalog lookup so Hearth &amp; Roam resolves each <code>line_items[].item.id</code> deterministically.',
      },
      changes: [
        '+ Compact Item Parser & Compact path & ~ token encoding panel',
        '− /.well-known/ucp & Permalink capability config panel',
        '~ Handoff state endpoint ready → path encoded',
        '~ Preserved items ready → 2 encoded',
      ],
      metrics: { rtts: 0, state: 'path encoded', items: { v: '2 encoded', tone: 'good' }, fallback: '303 redirect' },
      scene: scene(
        {
          surface: surface(),
          maya: maya(),
          compass: compass({ sub: 'builds /{items}' }),
          itemParser: box(405, 245, 'Compact Item Parser', { icon: 'code', tone: 'teal', sub: 'GET /{items}' }),
          hearth: hearth({ sub: 'line_items[2]' }),
          pathPanel: panel(460, 405, 'Compact path & ~ token encoding', [
            '+ /buy/kettle_01:1,beans_250g:2',
            '> gid://hr/Var/42 -> ~ + b64url:',
            '+   ~Z2lkOi8vaHIvVmFyLzQy:1',
            '! never %2F (routers break it)',
            '# qty: [1-9][0-9]* (no leading 0)',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'tap URL', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendPath: link('compass', 'itemParser', { label: 'GET /{items}', tone: 'blue' }),
          toCart: link('itemParser', 'hearth', { label: '2 line_items', tone: 'orange' }),
        },
        [{ path: ['pick', 'sendPath', 'toCart'], kind: 'profile', rate: 0.9 }],
      ),
    },
    {
      short: 'Query fields',
      chapter: 'technique',
      title: 'continue_to and JSON Pointer queries steer checkout',
      body: [
        'Compass adds query parameters to prefill extensions and state. UCP field paths omit the leading slash from JSON Pointers, like <code>discounts/codes/0=ROAST10</code> or <code>buyer/email=maya@...</code>.',
        'The control parameter <code>continue_to</code> states a root-relative destination path like <code>/cart</code> or <code>/checkout</code> (matching <code>^/(?!/)</code> and verified same-origin server-side).',
        'Compact path items always win over query overrides like <code>line_items/0/quantity=5</code>. Non-UCP params like <code>color=copper</code> pass through to the destination URL.',
      ],
      callout: {
        kind: 'tip',
        text: 'Duplicate normalized pointers like <code>buyer/email</code> and <code>/buyer/email</code> in one URL are rejected as ambiguous.',
      },
      changes: [
        '+ Query Field Mapper & Query rules & merge precedence panel',
        '− Compact Item Parser & Compact path & ~ token encoding panel',
        '~ Handoff state path encoded → intent + fields',
        '~ Preserved items 2 encoded → 2 + promo',
        '~ Fallback mode 303 redirect → 303 safe route',
      ],
      metrics: { rtts: 0, state: 'intent + fields', items: { v: '2 + promo', tone: 'good' }, fallback: '303 safe route' },
      scene: scene(
        {
          surface: surface(),
          maya: maya(),
          compass: compass({ sub: 'adds query fields' }),
          queryMap: box(405, 245, 'Query Field Mapper', { icon: 'filter', tone: 'teal', sub: 'continue_to + UCP ptrs' }),
          hearth: hearth({ sub: 'cart + ROAST10' }),
          qPanel: panel(460, 405, 'Query rules & merge precedence', [
            '> continue_to=/checkout (root /)',
            '+ discounts/codes/0=ROAST10',
            '+ attribution/utm_source=email',
            '  color=copper (non-UCP kept)',
            '! path qty wins over query qty',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'tap link', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendQ: link('compass', 'queryMap', { label: 'items + query', tone: 'blue' }),
          applyQ: link('queryMap', 'hearth', { label: 'prefill + dest', tone: 'orange' }),
        },
        [
          { path: ['pick', 'sendQ'], kind: 'profile', rate: 0.8 },
          { path: ['applyQ'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'GET / & query',
      chapter: 'technique',
      title: 'GET / and no-slash query params partition cleanly',
      body: [
        'Sometimes Compass only knows Maya’s postal code before she picks products, so it omits <code>/{items}</code> and calls the <code>GET /</code> route bound in <code>permalink.openapi.json</code>.',
        'Notice the rule: <code>config.endpoint</code> forbids a trailing slash, yet the query-only route resolves at <code>/buy?context/postal_code=94105</code> or <code>/buy/?...</code>.',
        'What about a query key without a slash like <code>buyer</code> or <code>color</code>? Hearth &amp; Roam prepends <code>/</code>: <code>/buyer</code> matches a UCP schema root, while <code>/color</code> is partitioned as a non-UCP param.',
      ],
      callout: {
        kind: 'insight',
        text: 'Partitioning checks only the first normalized JSON Pointer token against active Cart or Checkout roots, including extensions.',
      },
      changes: [
        '+ No-Slash Root Check & GET / & no-slash partitioning panel',
        '− Query Field Mapper & Query rules & merge precedence panel',
        '~ Handoff state intent + fields → partitioned',
        '~ Preserved items 2 + promo → 0 (ctx)',
      ],
      metrics: { rtts: 0, state: 'partitioned', items: '0 (ctx)', fallback: '303 safe route' },
      scene: scene(
        {
          surface: surface(),
          maya: maya(),
          compass: compass({ sub: 'GET / + query' }),
          rootCheck: box(405, 245, 'No-Slash Root Check', { icon: 'split', tone: 'teal', sub: 'prepend / -> UCP root?' }),
          hearth: hearth({ sub: 'postal 94105 ctx' }),
          partPanel: panel(460, 405, 'GET / & no-slash partitioning', [
            '> GET /buy?context/postal_code=...',
            '+ buyer -> /buyer (UCP root)',
            '+ context/... (UCP context field)',
            '  color=copper -> non-UCP param',
            '# endpoint has no trailing slash',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'GET /', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendCtx: link('compass', 'rootCheck', { label: 'no /{items}', tone: 'blue' }),
          toH: link('rootCheck', 'hearth', { label: 'UCP ctx only', tone: 'orange' }),
        },
        [
          { path: ['pick', 'sendCtx'], kind: 'profile', rate: 0.8 },
          { path: ['toH'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: '303 redirect',
      chapter: 'technique',
      title: 'Server resolution uses 303 See Other with strict privacy',
      body: [
        'When Maya clicks the link, her browser makes an unauthenticated GET request. Hearth &amp; Roam validates inputs, initializes server state, and never places an order or charges payment.',
        'It must answer with <code>303 See Other</code>, <code>Cache-Control: no-store</code>, and <code>Referrer-Policy: no-referrer</code> (never <code>301</code> or <code>308</code> permanent redirects or raw UCP JSON).',
        'UCP fields like <code>buyer/email</code> stay server-side, while <code>attribution/utm_source</code> may rewrite to <code>utm_source</code>. Non-UCP params like <code>color=copper</code> pass through, while sensitive tokens like <code>access_token</code> are stripped.',
      ],
      callout: {
        kind: 'warn',
        text: 'Reject unsafe <code>continue_to</code> strings like <code>//evil.example</code> or URL schemes, and fall back to a safe default destination.',
      },
      changes: [
        '+ 303 Redirect Resolver & 303 See Other & privacy filter panel',
        '− No-Slash Root Check & GET / & no-slash partitioning panel',
        '~ Handoff state partitioned → 303 resolved',
        '~ Preserved items 0 (ctx) → 2 initialized',
        '~ Fallback mode 303 safe route → safe 303 / 4xx',
      ],
      metrics: { rtts: 0, state: { v: '303 resolved', tone: 'good' }, items: { v: '2 initialized', tone: 'good' }, fallback: 'safe 303 / 4xx' },
      scene: scene(
        {
          surface: surface(),
          maya: maya({ sub: 'GET /buy/...' }),
          compass: compass({ sub: 'follows 303 redirect' }),
          resolver: box(395, 245, '303 Redirect Resolver', { icon: 'shield', tone: 'amber', sub: 'validates + strips PII' }),
          hearth: hearth({ sub: 'checkout / cart UI', tags: [tag('no-store · no-ref', 'green')] }),
          redirPanel: panel(460, 405, '303 See Other & privacy filter', [
            '+ HTTP/1.1 303 See Other (no 301)',
            '+ Cache-Control: no-store',
            '+ Referrer-Policy: no-referrer',
            '+ attr/utm_source -> utm_source',
            '! buyer/email & token stripped',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'GET /buy/...', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toRes: link('compass', 'resolver', { label: 'unauth GET', fromShift: -12, toShift: -12, tone: 'blue' }),
          toShop: link('resolver', 'hearth', { label: 'init cart', fromShift: -12, toShift: -12, tone: 'orange' }),
          back303: link('resolver', 'compass', { label: '303 Location', fromShift: 12, toShift: 12, tone: 'teal' }),
        },
        [
          { path: ['pick', 'toRes', 'toShop'], kind: 'profile', rate: 0.8 },
          { path: ['back303'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'continue_url',
      chapter: 'technique',
      title: 'Session-bound continue_url rescues failed API flows',
      body: [
        'A permalink launches shopping cold with 0 pre-session RTTs. By contrast, when Compass already talks over REST or MCP, Hearth &amp; Roam owns live session state.',
        'When an API call hits <code>requires_escalation</code>, <code>capabilities_incompatible</code>, or <code>422 version_unsupported</code>, the Business cannot finish via JSON alone.',
        'It returns a <span class="term">continue_url</span>, a server-supplied web URL that hands Maya off to resume an existing session or reach a contextual fallback page.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>continue_url</code> preserves server-built items, taxes, and 3DS challenges; <code>dev.ucp.shopping.permalink</code> starts from scratch via URL inputs.',
      },
      changes: [
        '+ REST / MCP Session & Permalink vs continue_url panel',
        '− Email / Chat zone',
        '− 303 Redirect Resolver & 303 See Other & privacy filter panel',
        '~ Pre-session RTTs 0 → 1',
        '~ Handoff state 303 resolved → session bound',
        '~ Preserved items 2 initialized → 2 on server',
        '~ Fallback mode safe 303 / 4xx → continue_url',
      ],
      metrics: { rtts: { v: 1, tone: 'warn' }, state: 'session bound', items: '2 on server', fallback: { v: 'continue_url', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'resumes in WebView' }),
          compass: compass({ icon: 'globe', sub: 'REST / MCP caller' }),
          apiGate: box(405, 245, 'REST / MCP Session', { icon: 'connector', tone: 'amber', sub: '1+ API RTT · UCP-Agent' }),
          hearth: hearth({ sub: 'chk_42 on server', tags: [tag('requires_escalation', 'amber')] }),
          cmpPanel: panel(460, 405, 'Permalink vs continue_url', [
            '> permalink: 0 RTT, cold entry',
            '+ continue_url: 1+ RTT, server',
            '! 422 version_unsupported -> web',
            '! capabilities_incompatible',
            '! requires_escalation -> chk_42',
          ]),
        },
        {
          apiCall: link('compass', 'apiGate', { label: 'POST /chk', fromShift: -12, toShift: -12, tone: 'blue' }),
          toSrv: link('apiGate', 'hearth', { label: 'UCP-Agent + sig', fromShift: -12, toShift: -12, tone: 'orange' }),
          retUrl: link('hearth', 'apiGate', { label: 'continue_url', fromShift: 12, toShift: 12, tone: 'amber' }),
          fwdUrl: link('apiGate', 'compass', { label: 'escalate web', fromShift: 12, toShift: 12, tone: 'amber' }),
          openWeb: link('compass', 'maya', { label: 'open WebView', fromSide: 't', toSide: 'b', tone: 'teal' }),
        },
        [
          { path: ['apiCall', 'toSrv'], pattern: ['sig', 'ucp'], rate: 0.8 },
          { path: ['retUrl', 'fwdUrl', 'openWeb'], kind: 'profile', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Statelessness skips live checks and hits URL budgets',
      body: [
        'Permalinks trade live validation for 0 pre-session RTTs. Until Maya clicks the link, Hearth &amp; Roam runs no stock check, price verification, or inventory hold.',
        'Because the endpoint is an unauthenticated GET, link-preview bots and prefetchers can hit it without buyer intent. URLs also leak in logs and referrers, so credentials, payment tokens, and API keys are strictly forbidden.',
        'URL length caps also limit large carts: keep QR codes under 512 octets, SMS under 1,024 octets, and email links under 2,048 octets.',
      ],
      callout: {
        kind: 'warn',
        text: 'A Business must accept at least 2,048 octets, yet oversized carts or secrets belong in a server session, not a URL.',
      },
      changes: [
        '+ Link-Preview Bot, URL Length Budget & Permalink limits & security panel',
        '− REST / MCP Session & Permalink vs continue_url panel',
        '~ Pre-session RTTs 1 → 0',
        '~ Handoff state session bound → unvalidated',
        '~ Preserved items 2 on server → URL bounded',
        '~ Fallback mode continue_url → redirect / 4xx',
      ],
      metrics: { rtts: 0, state: { v: 'unvalidated', tone: 'warn' }, items: { v: 'URL bounded', tone: 'warn' }, fallback: 'redirect / 4xx' },
      scene: scene(
        {
          maya: maya({ sub: 'unheld stock' }),
          compass: compass({ icon: 'mail', sub: 'builds static URL' }),
          bot: box(405, 118, 'Link-Preview Bot', { icon: 'search', tone: 'amber', sub: 'prefetches GET URL' }),
          budgetGate: box(405, 245, 'URL Length Budget', { icon: 'alert', tone: 'red', state: 'hot', sub: '512 / 1,024 / 2,048 B' }),
          hearth: hearth({ sub: 'no pre-click hold', tags: [tag('4xx if over cap', 'red')] }),
          tradePanel: panel(460, 405, 'Permalink limits & security', [
            '! No stock hold before click',
            '! Bots prefetch unauth GET URLs',
            '! No tokens, cookies, or keys',
            '  QR 512 · SMS 1024 · Mail 2048B',
            '# Big carts -> REST/MCP session',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'static link', fromSide: 'b', toSide: 't', tone: 'slate' }),
          botHit: link('compass', 'bot', { label: 'preview fetch', fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.22, style: 'dashed', tone: 'amber', labelAt: 0.68 }),
          botToH: link('bot', 'hearth', { label: 'GET (no charge)', fromSide: 'r', toSide: 't', style: 'dashed', tone: 'amber', labelAt: 0.38 }),
          overCap: link('compass', 'budgetGate', { label: '>2,048 octets', fromShift: 10, toShift: 10, tone: 'red', labelAt: 0.56 }),
          rejectCap: link('budgetGate', 'hearth', { label: '4xx / fallback', fromShift: 10, toShift: 10, style: 'fail' }),
        },
        [
          { path: ['pick', 'botHit', 'botToH'], kind: 'profile', rate: 0.7 },
          { path: ['overCap', 'rejectCap'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: stateless permalinks vs session-bound handoffs',
      body: [
        `<ul class="takeaways">
          <li><b>Discovery:</b> <code>dev.ucp.shopping.permalink</code> publishes an HTTPS <code>config.endpoint</code> with no trailing slash, query, or fragment.</li>
          <li><b>Compact item paths:</b> Encode <code>item_id_token:quantity</code> directly for safe IDs or with <code>~</code> plus unpadded base64url, never <code>%2F</code>.</li>
          <li><b>Query partitioning:</b> Steer with root-relative <code>continue_to</code>, map JSON Pointer fields (including extensions), pass non-UCP params through, and keep path quantities authoritative.</li>
          <li><b>Safe resolution:</b> Return <code>303 See Other</code> with <code>Cache-Control: no-store</code> and <code>Referrer-Policy: no-referrer</code>, never <code>301</code>, <code>308</code>, or raw JSON.</li>
          <li><b>Permalinks vs <code>continue_url</code>:</b> Permalinks start cold in 0 RTTs within URL budgets (512 to 2,048 octets); <code>continue_url</code> rescues live server sessions.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Catalog Search, Lookup &amp; Sale-Basis Pricing</b>. Searching Hearth &amp; Roam’s catalog, resolving variants, and buying goods by weight.',
      },
      changes: [
        '+ Handoff Router & Handoff decision matrix panel',
        '− Link-Preview Bot, URL Length Budget & Permalink limits & security panel',
        '~ Handoff state unvalidated → cold | bound',
        '~ Preserved items URL bounded → 2 preserved',
        '~ Fallback mode redirect / 4xx → 303 + continue',
      ],
      metrics: { rtts: 0, state: { v: 'cold | bound', tone: 'good' }, items: { v: '2 preserved', tone: 'good' }, fallback: { v: '303 + continue', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'browser / WebView' }),
          compass: compass({ icon: 'globe', sub: 'Platform chooser' }),
          router: box(395, 245, 'Handoff Router', { icon: 'split', tone: 'teal', sub: 'permalink vs continue_url' }),
          hearth: hearth({ sub: 'cart / checkout UI', tags: [tag('safe handoff', 'green')] }),
          recapPanel: panel(460, 405, 'Handoff decision matrix', [
            '+ Permalink: 0 RTT GET -> 303',
            '+ GET / & /{items} + field paths',
            '  continue_url: saved server cart',
            '+ Embedded EP: rich iframe RPC',
            '# Never store secrets in URLs',
          ]),
        },
        {
          pick: link('maya', 'compass', { label: 'intent', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toRtr: link('compass', 'router', { label: 'GET or API', tone: 'blue' }),
          permPath: link('router', 'hearth', { label: '303 permalink', fromShift: -12, toShift: -12, tone: 'teal' }),
          apiPath: link('hearth', 'router', { label: 'continue_url', fromShift: 12, toShift: 12, tone: 'amber' }),
        },
        [
          { path: ['pick', 'toRtr', 'permPath'], kind: 'profile', rate: 0.8 },
          { path: ['apiPath'], pattern: ['sig', 'ucp'], rate: 0.6 },
        ],
      ),
    },
  ],
};
