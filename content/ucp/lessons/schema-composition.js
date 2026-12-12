import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform), Hearth & Roam (Business), schema files, Authority Binding,
// allOf composer, and directional resolvers (fixed icons/tones per notes/ucp/plan.md).
const compass = (x = 95, y = 195, o = {}) =>
  box(x, y, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });
const hearth = (x = 705, y = 195, o = {}) =>
  box(x, y, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business', ...o });
const baseSchema = (x = 400, y = 78, o = {}) =>
  box(x, y, 'checkout.json', { icon: 'file', tone: 'teal', sub: 'core schema', ...o });
const extSchema = (x = 615, y = 78, o = {}) =>
  box(x, y, 'discount.json', { icon: 'file', tone: 'teal', sub: 'extends checkout', ...o });
const auth = (x = 215, y = 78, o = {}) =>
  box(x, y, 'Authority Binding', { icon: 'shield', tone: 'amber', sub: 'host provenance', ...o });
const composer = (x = 400, y = 205, o = {}) =>
  box(x, y, 'allOf Composer', { icon: 'merge', tone: 'blue', sub: 'runtime merge', ...o });

export default {
  id: 'schema-composition',
  title: 'Dynamic Schema Composition & Extensions',
  summary: 'How allOf composition, 1 + N validation layers, and ucp_request/ucp_response avoid 2^N schema bloat.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'combos', label: 'Schema variants', better: 'lower' },
    { key: 'layers', label: 'Validation layers' },
    { key: 'extraB', label: 'Unused bytes', unit: 'B', better: 'lower' },
    { key: 'valid', label: 'Validation' },
  ],
  legend: ['profile', 'ucp', 'fail', 'sig'],
  goals: [
    { text: 'Why static extension subsets explode into 2^N schemas', step: 2 },
    { text: 'How allOf composition merges base and extension schemas at runtime', step: 3 },
    { text: 'How multi-parent extensions map $defs keys to active capabilities', step: 4 },
    { text: 'Why Businesses build 1 + N validation layers instead of 2^N', step: 5 },
    { text: 'How ucp_request and ucp_response filter directional fields cleanly', step: 8 },
    { text: 'Why closed additionalProperties: false breaks allOf extension branches', step: 9 },
  ],
  quiz: [
    {
      q: 'Hearth & Roam supports 6 checkout extensions using 1 + N validation layers. Compass negotiates only <code>dev.ucp.shopping.checkout</code> and <code>dev.ucp.shopping.discount</code>, yet sends a loyalty field. What happens?',
      options: [
        'Hearth & Roam rejects the request because its full schema requires loyalty fields',
        'Hearth & Roam validates base and discount layers only, ignoring unnegotiated loyalty fields',
        'Hearth & Roam compiles a fresh 2^6 static variant combining all three capabilities',
        'Hearth & Roam activates the loyalty layer automatically because the field is present',
      ],
      answer: 1,
      why: 'With 1 + N layers, the Business runs only the base layer and the negotiated extension layers (here discount). Unnegotiated extension fields are ignored as unknown open-object properties and are never validated or read.',
    },
    {
      q: 'Compass negotiates <code>dev.ucp.shopping.discount</code> alongside <code>dev.ucp.shopping.cart</code> first, then converts to <code>dev.ucp.shopping.checkout</code>. How does one <code>discount.json</code> file extend both?',
      options: [
        'It duplicates its entire schema into separate cart_discount.json and checkout_discount.json files',
        'It places cart fields under additionalProperties and skips checkout validation rules',
        'It resolves whichever active root capability name matches inside its $defs map via allOf',
        'It replaces checkout.json completely so only discount fields are validated at checkout',
      ],
      answer: 2,
      why: 'Under UCP’s Schema Resolution Convention, a multi-parent extension defines one <code>$defs</code> entry per declared parent (such as <code>dev.ucp.shopping.cart</code> and <code>dev.ucp.shopping.checkout</code>). The runtime picks the entry matching the active root capability.',
    },
    {
      q: 'A checkout schema sets <code>"ucp_request": "omit"</code> on <code>totals</code>, and <code>token_credential.json</code> sets <code>"ucp_response": "omit"</code> on <code>token</code>. What does resolved validation enforce?',
      options: [
        'Callers omit server-computed totals on requests, and Businesses omit payment tokens on responses',
        'Callers send totals on create requests, while Businesses echo the token back for confirmation',
        'Both totals and token are deleted from every schema so neither party sends them',
        'Totals become required on complete requests while token becomes optional on responses',
      ],
      answer: 0,
      why: '<code>ucp_request: "omit"</code> strips server-owned fields like <code>totals</code> from resolved request schemas, while <code>ucp_response: "omit"</code> stops Businesses from echoing sensitive write-only payment tokens back in responses.',
    },
    {
      q: 'A developer adds <code>"additionalProperties": false</code> to <code>checkout.json</code> to catch typos while testing <code>dev.ucp.shopping.fulfillment</code>. Why do extended checkouts fail?',
      options: [
        'JSON Schema flattens allOf branches into one merged map before checking property names',
        'Fulfillment schemas cannot reference checkout.json when Authority Binding is enabled',
        'Hearth & Roam must regenerate 2^6 static files whenever additionalProperties is set',
        'Each allOf branch validates independently, so the closed base branch rejects fulfillment',
      ],
      answer: 3,
      why: 'In JSON Schema Draft 2020-12, every <code>allOf</code> branch evaluates the whole payload independently. Closing <code>checkout.json</code> with <code>additionalProperties: false</code> causes the base branch to reject fields added by sibling extension branches.',
    },
  ],
  steps: [
    {
      short: 'Base schema',
      chapter: 'setup',
      title: 'Core checkout.json defines the base shape',
      body: [
        'Hearth & Roam sells coffee and kettles through Compass over <code>dev.ucp.shopping.checkout</code>. Core transport specs reference <code>checkout.json</code> only, never listing extension fields inline.',
        'The core schema defines base fields (<code>ucp</code>, <code>id</code>, <code>line_items</code>, <code>status</code>, <code>currency</code>, <code>totals</code>, <code>links</code>) and leaves <code>additionalProperties: true</code> so negotiated extensions can attach smoothly.',
      ],
      callout: {
        kind: 'tip',
        text: 'Leaving the root schema open lets Hearth & Roam support optional features without rewriting core transport bindings.',
      },
      metrics: { combos: 1, layers: 1, extraB: 0, valid: 'base only' },
      scene: scene(
        {
          compass: compass(),
          baseSchema: baseSchema(),
          hearth: hearth(),
          basePanel: panel(400, 385, 'checkout.json (core fields)', [
            '  ucp, id, status, currency',
            '  line_items, totals, links',
            '+ additionalProperties: true',
            '# OpenAPI / MCP ref base only',
          ]),
        },
        {
          fetchBase: link('compass', 'baseSchema', { label: 'GET checkout.json', fromSide: 't', toSide: 'l', tone: 'teal' }),
          valBase: link('baseSchema', 'hearth', { label: 'validates base', fromSide: 'r', toSide: 't', style: 'dashed', tone: 'teal' }),
          callBase: link('compass', 'hearth', { label: 'POST /checkout-sessions', tone: 'blue' }),
        },
        [
          { path: ['fetchBase'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['callBase'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: '2^N explosion',
      chapter: 'problem',
      title: 'Static extension subsets explode as 2^N schemas',
      body: [
        'Hearth & Roam supports six checkout extensions: <code>dev.ucp.shopping.fulfillment</code>, <code>dev.ucp.shopping.discount</code>, <code>dev.ucp.shopping.buyer_consent</code>, <code>dev.ucp.common.loyalty</code>, <code>dev.ucp.common.payment.ap2_mandate</code>, and <code>com.hearthandroam.giftwrap</code>.',
        'Different Platforms negotiate different subsets after capability intersection. Pre-generating one static schema for every subset of six extensions produces 64 combinatorial variants (2^6).',
      ],
      callout: {
        kind: 'warn',
        text: 'Four more extensions jump from 64 variants to 1,024 static schemas. Pre-building every combination cannot scale.',
      },
      changes: [
        '+ Static Schema Matrix (2^6 = 64)',
        '+ 6 checkout extensions & Static build explosion panels',
        '− checkout.json & core fields panel',
        '~ Schema variants 1 → 64',
        '~ Validation layers 1 → 64',
        '~ Validation base only → 2^6 bloat',
      ],
      metrics: { combos: { v: 64, tone: 'bad' }, layers: { v: 64, tone: 'bad' }, extraB: 0, valid: { v: '2^6 bloat', tone: 'bad' } },
      scene: scene(
        {
          compass: compass(),
          matrix: box(400, 92, 'Static Schema Matrix', {
            icon: 'table',
            tone: 'red',
            state: 'hot',
            load: 1,
            sub: '2^6 = 64 static files',
            tags: [tag('combinatorial bloat', 'red')],
          }),
          hearth: hearth(),
          extList: panel(205, 385, '6 checkout extensions (N = 6)', [
            '  fulfillment · discount',
            '  buyer_consent · loyalty',
            '  ap2_mandate · giftwrap',
            '# different subset per agent',
          ]),
          explodePanel: panel(595, 385, 'Static build explosion', [
            '! N = 6  -> 64 schema variants',
            '! N = 10 -> 1,024 static files',
            '! 1 giant schema adds dead fields',
          ]),
        },
        {
          pickVar: link('compass', 'matrix', { label: 'subset?', fromSide: 't', toSide: 'l', style: 'fail', labelAt: 0.24 }),
          genVar: link('hearth', 'matrix', { label: 'prebuild 64×', fromSide: 't', toSide: 'r', tone: 'red' }),
          callVar: link('compass', 'hearth', { label: 'variant mismatch', style: 'dashed', tone: 'red' }),
        },
        [
          { path: ['pickVar'], kind: 'fail', rate: 0.9 },
          { path: ['genVar'], kind: 'profile', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'allOf pattern',
      chapter: 'solution',
      title: 'Extensions compose dynamically with allOf',
      body: [
        'UCP avoids static combinations through <span class="term">allOf composition</span>, merging a base schema with active extension schemas via JSON Schema <code>allOf</code> at runtime.',
        'Each extension declares <code>extends</code> in the profile and exposes a <code>$defs</code> entry keyed by parent capability name (such as <code>dev.ucp.shopping.checkout</code>) wrapping <code>checkout.json</code>.',
        'Compass first checks Authority Binding on <code>ucp.dev</code>, then fetches <code>checkout.json</code> and <code>discount.json</code> to compose one active schema.',
      ],
      callout: {
        kind: 'insight',
        text: 'Following UCP’s Resolution Flow (fetch, verify <code>requires</code>, compose, validate) turns 64 variants into 1 runtime composition.',
      },
      changes: [
        '+ Authority Binding, checkout.json, discount.json',
        '+ allOf Composer & Extension Schema Pattern panel',
        '− Static Schema Matrix, 6 checkout extensions, Static build explosion',
        '~ Schema variants 64 → 1',
        '~ Validation layers 64 → 2',
        '~ Validation 2^6 bloat → allOf composed',
      ],
      metrics: { combos: 1, layers: 2, extraB: 0, valid: 'allOf composed' },
      scene: scene(
        {
          compass: compass(85, 205),
          auth: auth(225, 78),
          baseSchema: baseSchema(435, 78),
          extSchema: extSchema(635, 78),
          composer: composer(400, 205),
          hearth: hearth(705, 205, { tags: [tag('active: discount', 'green')] }),
          patternPanel: panel(400, 385, 'Extension Schema Pattern ($defs)', [
            '> $defs["dev.ucp.shopping.checkout"]',
            '  allOf: [',
            '    { "$ref": "checkout.json" },',
            '    { properties: { discounts } }',
            '  ]',
          ]),
        },
        {
          toAuth: link('compass', 'auth', { label: 'check host', fromSide: 't', toSide: 'l', tone: 'amber', labelAt: 0.42 }),
          authOk: link('auth', 'composer', { label: 'bound ok', fromSide: 'b', toSide: 'l', tone: 'amber', labelAt: 0.48 }),
          getBase: link('baseSchema', 'composer', { label: 'base', fromSide: 'b', toSide: 't', toShift: -12, tone: 'teal' }),
          getExt: link('extSchema', 'composer', { label: 'discount', fromSide: 'b', toSide: 't', toShift: 14, tone: 'teal' }),
          toBiz: link('composer', 'hearth', { label: 'composed payload', tone: 'blue' }),
        },
        [
          { path: ['toAuth', 'authOk'], kind: 'sig', rate: 0.7 },
          { path: ['getBase'], kind: 'profile', rate: 0.7 },
          { path: ['getExt'], kind: 'profile', rate: 0.7 },
          { path: ['toBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Multi-parent',
      chapter: 'technique',
      title: 'Multi-parent extensions map $defs to active parents',
      body: [
        'One extension often serves multiple capabilities. In <code>discount.json</code>, <code>extends</code> lists both <code>dev.ucp.shopping.cart</code> and <code>dev.ucp.shopping.checkout</code>.',
        'Under UCP’s Schema Resolution Convention, the extension places one <code>$defs</code> block under each parent’s reverse-domain name. Compass picks whichever parent matches the active operation.',
        'When Maya builds a cart, Compass resolves the cart entry; at checkout, it resolves the checkout entry with its extra completion rules.',
      ],
      changes: [
        '+ cart.json parent schema',
        '+ discount.json (multi-parent) panel',
        '− Authority Binding & Extension Schema Pattern panel',
        '~ discount.json resolves cart or checkout',
        '~ Validation allOf composed → multi-parent',
      ],
      metrics: { combos: 1, layers: 2, extraB: 0, valid: 'multi-parent' },
      scene: scene(
        {
          compass: compass(95, 205),
          cartSchema: box(195, 78, 'cart.json', { icon: 'file', tone: 'teal', sub: 'dev.ucp.shopping.cart' }),
          baseSchema: baseSchema(400, 78, { sub: 'shopping.checkout' }),
          extSchema: extSchema(625, 78, { sub: '2 $defs parents' }),
          composer: composer(400, 205, { sub: 'picks $defs[root]' }),
          hearth: hearth(705, 205),
          multiPanel: panel(400, 385, 'discount.json (multi-parent)', [
            '> $defs["dev.ucp.shopping.cart"]',
            '  allOf: [cart.json, {discounts}]',
            '> $defs key: shopping.checkout',
            '  allOf: [checkout.json, {+rules}]',
            '# resolves active root only',
          ]),
        },
        {
          getCart: link('cartSchema', 'composer', { label: 'cart root', fromSide: 'b', toSide: 't', toShift: -18, mid: 0.35, tone: 'teal' }),
          getBase: link('baseSchema', 'composer', { label: 'checkout root', fromSide: 'b', toSide: 't', toShift: 0, labelAt: 0.72, tone: 'teal' }),
          getExt: link('extSchema', 'composer', { label: '$defs[root]', fromSide: 'b', toSide: 't', toShift: 18, mid: 0.35, tone: 'teal' }),
          sendReq: link('compass', 'composer', { label: 'active root', tone: 'blue' }),
          toBiz: link('composer', 'hearth', { label: 'cart or checkout', tone: 'blue' }),
        },
        [
          { path: ['getCart'], kind: 'profile', rate: 0.55 },
          { path: ['getBase'], kind: 'profile', rate: 0.7 },
          { path: ['getExt'], kind: 'profile', rate: 0.7 },
          { path: ['sendReq', 'toBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: '1 + N layers',
      chapter: 'technique',
      title: 'Businesses validate with 1 + N layers, not 2^N',
      body: [
        'On the server, Hearth & Roam avoids 64 static builds by generating 7 validation layers (1 + 6). It builds one base layer plus six isolated extension layers.',
        'On each call, Hearth & Roam validates against the base layer first, then runs only the active negotiated extension layers.',
        'Compass negotiated <code>discount</code> and <code>dev.ucp.shopping.fulfillment</code>. Hearth & Roam runs 3 of its 7 layers and ignores unnegotiated fields.',
      ],
      callout: {
        kind: 'tip',
        text: 'This 1 + N pattern scales linearly as N grows and matches <code>allOf</code> validation without name collisions.',
      },
      changes: [
        '+ Hearth & Roam 1 + 6 = 7 layers zone & layer nodes',
        '+ Negotiated session & 1 + N validation pipeline panels',
        '− cart.json, checkout.json, discount.json, allOf Composer, multi-parent panel',
        '~ Validation layers 2 → 7',
        '~ Validation multi-parent → 1 + N active',
      ],
      metrics: { combos: 1, layers: 7, extraB: 0, valid: { v: '1 + N active', tone: 'good' } },
      scene: scene(
        {
          compass: compass(120, 165),
          subPanel: panel(165, 375, 'Negotiated session (3 of 7)', [
            '+ dev.ucp.shopping.checkout',
            '+ dev.ucp.shopping.discount',
            '+ dev.ucp.shopping.fulfillment',
            '# 4 unnegotiated layers skipped',
          ]),
          bizZone: zone(575, 250, 410, 445, 'Hearth & Roam · 1 + 6 = 7 layers', { tone: 'orange', sub: 'linear scaling' }),
          baseLayer: box(470, 108, 'Base Layer (1)', { icon: 'layers', tone: 'orange', sub: 'core models' }),
          extLayer: box(470, 222, 'Ext Layers (+6)', { icon: 'filter', tone: 'teal', sub: '2 active · 4 skipped' }),
          hearth: hearth(695, 165, { sub: 'handler', tags: [tag('3 layers run', 'green')] }),
          srvPanel: panel(575, 375, '1 + N validation pipeline', [
            '+ layer[base]:     validate core',
            '+ layer[discount]: validate codes',
            '+ layer[fulfill]:  validate ship',
            '# 64 combinations -> 7 layers',
          ]),
        },
        {
          toBase: link('compass', 'baseLayer', { label: 'core check', tone: 'blue', toSide: 'l' }),
          toExt: link('compass', 'extLayer', { label: 'active exts', tone: 'teal', fromSide: 'b', toSide: 'l' }),
          baseOk: link('baseLayer', 'hearth', { tone: 'orange', label: 'ok' }),
          extOk: link('extLayer', 'hearth', { tone: 'teal', label: 'ok' }),
        },
        [
          { path: ['toBase', 'baseOk'], kind: 'ucp', rate: 0.8 },
          { path: ['toExt', 'extOk'], kind: 'profile', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Shared shape',
      chapter: 'problem',
      title: 'One bidirectional shape wastes bytes and leaks tokens',
      body: [
        'In UCP, checkout requests and responses share one resource model. Without directional filtering, both sides can ship fields belonging only to the other party.',
        'In this illustrative payload, Compass sends server-computed <code>id</code>, <code>status</code>, <code>totals</code>, and <code>links</code> on create (240 B wasted). Hearth & Roam also echoes write-only <code>token</code> back (80 B leaked).',
        'Total unused or leaked payload hits 320 B, forcing callers to guess server fields and exposing payment credentials.',
      ],
      callout: {
        kind: 'warn',
        text: 'Payment credentials must flow Platform → Business only. Echoing a token back breaks UCP’s security boundary.',
      },
      changes: [
        '+ Undirected Schema, Request bloat, Response token leak panels',
        '− Hearth & Roam zone, Base Layer (1), Ext Layers (+6), Negotiated session, 1 + N pipeline',
        '~ Unused bytes 0 → 320 B',
        '~ Validation 1 + N active → direction leak',
      ],
      metrics: { combos: 1, layers: 7, extraB: { v: 320, tone: 'bad' }, valid: { v: 'direction leak', tone: 'bad' } },
      scene: scene(
        {
          compass: compass(95, 200, { tags: [tag('+240 B dead fields', 'red')] }),
          undir: box(400, 102, 'Undirected Schema', {
            icon: 'file',
            tone: 'red',
            state: 'hot',
            sub: 'same shape both ways',
          }),
          hearth: hearth(705, 200, { tags: [tag('+80 B token echo', 'red')] }),
          reqPanel: panel(210, 385, 'Request bloat (+240 B)', [
            '! sends id, status, totals',
            '! sends links & applied discounts',
            '# server overwrites all of them',
          ]),
          respPanel: panel(590, 385, 'Response token leak (+80 B)', [
            '! echoes payment credential token',
            '! widens credential exposure',
            '# 240 B + 80 B = 320 B wasted',
          ]),
        },
        {
          reqLink: link('compass', 'undir', { label: 'POST +240 B', fromSide: 't', toSide: 'l', style: 'fail', labelAt: 0.25 }),
          fwdLink: link('undir', 'hearth', { label: 'accepts bloat', fromSide: 'r', toSide: 't', tone: 'red' }),
          echoLink: link('hearth', 'compass', {
            label: 'echoes token (+80 B)',
            style: 'fail',
            labelAt: 0.25,
          }),
        },
        [
          { path: ['reqLink', 'fwdLink'], kind: 'fail', rate: 0.9 },
          { path: ['echoLink'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'ucp_request',
      chapter: 'solution',
      title: 'ucp_request strips server fields per operation',
      body: [
        'UCP attaches <span class="term">ucp_request</span> annotations to schema fields, marking each property as <code>omit</code>, <code>required</code>, or <code>optional</code> (globally or per operation).',
        'In <code>checkout.json</code>, <code>status</code>, <code>totals</code>, and <code>links</code> carry <code>"omit"</code>. Meanwhile, <code>line_items</code> is <code>required</code> on create and update, and <code>payment</code> is <code>required</code> on complete.',
        'Resolving the request view removes all 240 B of dead fields, leaving only the 80 B response token leak.',
      ],
      changes: [
        '+ ucp_request View & ucp_request annotations panel',
        '− Undirected Schema & Request bloat panel',
        '~ Unused bytes 320 → 80 B',
        '~ Validation direction leak → request clean',
      ],
      metrics: { combos: 1, layers: 7, extraB: { v: 80, tone: 'warn' }, valid: 'request clean' },
      scene: scene(
        {
          compass: compass(95, 200, { tags: [tag('request trimmed', 'green')] }),
          reqView: box(400, 102, 'ucp_request View', {
            icon: 'filter',
            tone: 'blue',
            sub: '--request --op create',
          }),
          hearth: hearth(705, 200, { tags: [tag('+80 B token echo', 'amber')] }),
          reqRules: panel(210, 385, 'ucp_request annotations', [
            '+ id, status, totals  -> "omit"',
            '+ line_items: create  -> "required"',
            '+ discounts: complete -> "omit"',
            '+ payment:   complete -> "required"',
          ]),
          respPanel: panel(590, 385, 'Response still unfiltered (80 B)', [
            '! payment token still echoed',
            '# 320 B - 240 B = 80 B remaining',
            '# needs response-side annotation',
          ]),
        },
        {
          reqClean: link('compass', 'reqView', { label: 'create payload', fromSide: 't', toSide: 'l', tone: 'blue' }),
          reqOk: link('reqView', 'hearth', { label: '-240 B trimmed', fromSide: 'r', toSide: 't', tone: 'blue' }),
          echoLink: link('hearth', 'compass', {
            label: 'echoes token (+80 B)',
            style: 'fail',
            labelAt: 0.25,
          }),
        },
        [
          { path: ['reqClean', 'reqOk'], kind: 'ucp', rate: 0.9 },
          { path: ['echoLink'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'ucp_response',
      chapter: 'technique',
      title: 'ucp_response hides tokens and guarantees explanations',
      body: [
        'For responses, UCP defines <span class="term">ucp_response</span> with the same values (<code>omit</code>, <code>required</code>, <code>optional</code>) to control what a Business sends back.',
        'In <code>token_credential.json</code>, <code>token</code> carries <code>"omit"</code> so Businesses never echo write-only credentials, eliminating the final 80 B leak (80 − 80 = 0 B).',
        'Conversely, <code>buyer_consent.json</code> sets <code>"required"</code> on consent <code>description</code>, guaranteeing Maya always receives clear disclosure text.',
      ],
      changes: [
        '+ Directional Resolver & ucp_response panel',
        '− ucp_request View & unfiltered panel',
        '~ Unused bytes 80 → 0 B',
        '~ Validation request clean → direction ok',
      ],
      metrics: { combos: 1, layers: 7, extraB: 0, valid: { v: 'direction ok', tone: 'good' } },
      scene: scene(
        {
          compass: compass(95, 200, { tags: [tag('0 B bloat', 'green')] }),
          dirView: box(400, 102, 'Directional Resolver', {
            icon: 'filter',
            tone: 'teal',
            sub: 'ucp_request + ucp_response',
          }),
          hearth: hearth(705, 200, { tags: [tag('0 B token echo', 'green')] }),
          reqRules: panel(210, 385, 'ucp_request (Compass -> Biz)', [
            '+ id, status, totals -> "omit"',
            '+ consent.description -> "omit"',
            '+ payment token: sent on complete',
          ]),
          respRules: panel(590, 385, 'ucp_response (Biz -> Compass)', [
            '+ credential.token -> "omit"',
            '+ consent.description -> "required"',
            '+ totals & status: returned',
          ]),
        },
        {
          reqClean: link('compass', 'dirView', { label: 'request view', fromSide: 't', toSide: 'l', tone: 'blue' }),
          reqOk: link('dirView', 'hearth', { label: 'validated', fromSide: 'r', toSide: 't', tone: 'blue' }),
          respClean: link('hearth', 'compass', {
            label: 'response view (0 B leak)',
            tone: 'teal',
          }),
        },
        [
          { path: ['reqClean', 'reqOk'], kind: 'ucp', rate: 0.9 },
          { path: ['respClean'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Closed root',
      chapter: 'problem',
      title: 'Closed additionalProperties breaks allOf composition',
      body: [
        'What if an engineer seals <code>checkout.json</code> with <code>"additionalProperties": false</code> (or turns on <code>ucp-schema --strict true</code>) to catch misspelled field names?',
        'Every branch inside <code>allOf</code> validates the full document independently. The closed base branch rejects <code>discounts</code> and <code>fulfillment</code> added by sibling extension branches.',
        'Valid extended checkouts fail validation immediately unless extensible objects stay open.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>allOf</code> intersects constraints; it never unions property maps across branches. Closed objects lock out every extension.',
      },
      changes: [
        '+ Base Branch, Ext Branch, Draft 2020-12 Validator',
        '+ Why additionalProperties: false fails panel',
        '− Compass, Hearth & Roam, Directional Resolver & directional panels',
        '~ Validation direction ok → allOf conflict',
      ],
      metrics: { combos: 1, layers: 7, extraB: 0, valid: { v: 'allOf conflict', tone: 'bad' } },
      scene: scene(
        {
          baseBranch: box(175, 108, 'Base Branch (allOf[0])', {
            icon: 'lock',
            tone: 'red',
            state: 'hot',
            sub: 'additionalProperties: false',
            tags: [tag('rejects discounts', 'red')],
          }),
          extBranch: box(625, 108, 'Ext Branch (allOf[1])', {
            icon: 'layers',
            tone: 'teal',
            sub: 'adds discounts, fulfillment',
          }),
          validator: box(400, 235, 'Draft 2020-12 Validator', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'composed payload rejected',
          }),
          trapPanel: panel(400, 395, 'Why additionalProperties: false fails', [
            '! each allOf branch checks whole body',
            '! base branch rejects "discounts"',
            '! --strict true triggers same conflict',
            '+ checkout.json keeps it true',
          ]),
        },
        {
          bLink: link('baseBranch', 'validator', { label: 'rejects key', fromSide: 'b', toSide: 'l', style: 'fail', labelAt: 0.76 }),
          eLink: link('extBranch', 'validator', { label: 'adds "discounts"', fromSide: 'b', toSide: 'r', tone: 'teal', labelAt: 0.28 }),
        },
        [
          { path: ['bLink'], kind: 'fail', rate: 0.9 },
          { path: ['eLink'], kind: 'profile', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Balancing runtime fetch cost and open schemas',
      body: [
        'Dynamic composition trades build-time bloat for two runtime costs. First, resolving remote schemas adds network round trips on cold starts and requires Authority Binding plus SSRF guards.',
        'HTTP caching (<code>Cache-Control: public</code>) removes warm schema-fetch latency so Compass reuses validated schemas across sessions.',
        'Second, schema authors must keep extensible objects open and prefer open string vocabularies over closed <code>enum</code> or <code>oneOf</code> lists.',
      ],
      callout: {
        kind: 'insight',
        text: 'An <code>allOf</code> of two <code>enum</code> or <code>oneOf</code> blocks intersects them instead of adding new values. Keep growing sets open.',
      },
      changes: [
        '+ Compass, Hearth & Roam, Schema Cache, Authority Binding',
        '+ Runtime resolution & Open-schema panels',
        '− Base Branch, Ext Branch, Validator, additionalProperties panel',
        '~ Validation allOf conflict → cached + open',
      ],
      metrics: { combos: 1, layers: 7, extraB: 0, valid: { v: 'cached + open', tone: 'good' } },
      scene: scene(
        {
          compass: compass(95, 195, { tags: [tag('warm schema cache', 'green')] }),
          cache: box(275, 78, 'Schema Cache', { icon: 'layers', tone: 'teal', sub: 'HTTP cache + SSRF safe' }),
          auth: auth(550, 78, { sub: 'host + requires' }),
          hearth: hearth(705, 195, { tags: [tag('1 + 6 layers', 'green')] }),
          costPanel: panel(210, 385, 'Runtime resolution trade-off', [
            '! cold fetch adds schema RTTs',
            '+ HTTP cache cuts warm RTTs to 0',
            '+ Authority Binding + SSRF checks',
          ]),
          openPanel: panel(590, 385, 'Open-schema authoring discipline', [
            '+ additionalProperties: true / open',
            '! avoid closed enum & oneOf traps',
            '# allOf intersects, never unions',
          ]),
        },
        {
          toCache: link('compass', 'cache', { label: 'cache lookup', fromSide: 't', toSide: 'l', labelAt: 0.74, tone: 'teal' }),
          toAuth: link('cache', 'auth', { label: 'on miss', style: 'dashed', tone: 'amber' }),
          authToBiz: link('auth', 'hearth', { label: 'bound', fromSide: 'r', toSide: 't', labelAt: 0.72, style: 'dashed', tone: 'amber' }),
          callBiz: link('compass', 'hearth', { label: 'validated checkout', tone: 'blue' }),
        },
        [
          { path: ['toCache'], kind: 'profile', bounce: true, back: 'profile', rate: 0.9 },
          { path: ['toAuth'], kind: 'sig', rate: 0.4 },
          { path: ['callBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: composable, layered, directional schemas',
      body: [
        '<ul class="takeaways">'
          + '<li>Pre-building static subsets of <em>N</em> extensions explodes as 2^<em>N</em> variants (64 for 6 extensions); dynamic composition avoids that build wall.</li>'
          + '<li><b>allOf composition</b> lets extensions declare <code>extends</code> and <code>$defs</code> entries keyed by active parent capabilities (like cart and checkout).</li>'
          + '<li>Businesses avoid 2^<em>N</em> builds with <b>1 + <em>N</em> layers</b> (7 layers for 6 extensions), checking base plus active negotiated layers only.</li>'
          + '<li><b>ucp_request</b> strips server-computed fields per operation, while <b>ucp_response</b> hides write-only payment tokens and preserves consent text.</li>'
          + '<li>Keep extensible objects open (never <code>additionalProperties: false</code> on roots), avoid closed <code>enum</code>/<code>oneOf</code> traps, and cache verified schemas.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Release Snapshots, Versioning &amp; requires</b>. How date-based YYYY-MM-DD snapshots, supported_versions, and requires keep versions aligned.',
      },
      changes: [
        '+ allOf Composer & Composable schemas in practice panel',
        '− Schema Cache, Authority Binding, and trade-off panels',
        '~ Validation cached + open → 1 + N ready',
      ],
      metrics: { combos: 1, layers: 7, extraB: 0, valid: { v: '1 + N ready', tone: 'good' } },
      scene: scene(
        {
          compass: compass(95, 200, { tags: [tag('dynamic allOf', 'blue')] }),
          composer: composer(400, 102, { sub: 'cached · bound · directional', tags: [tag('ucp_request / response', 'teal')] }),
          hearth: hearth(705, 200, { tags: [tag('1 + 6 = 7 layers', 'green')] }),
          recapPanel: panel(400, 375, 'Composable schemas in practice', [
            '+ 2^N static -> 1 dynamic allOf',
            '+ multi-parent $defs[root_cap]',
            '+ Business builds 1 + N layers',
            '+ ucp_request / ucp_response trim',
            '+ open roots + cached fetches',
          ]),
        },
        {
          reqFlow: link('compass', 'composer', { label: 'request view', fromSide: 't', toSide: 'l', tone: 'blue' }),
          bizFlow: link('composer', 'hearth', { label: 'base + active', fromSide: 'r', toSide: 't', tone: 'orange' }),
          respFlow: link('hearth', 'compass', { label: 'response view (0 B leak)', tone: 'teal' }),
        },
        [
          { path: ['reqFlow', 'bizFlow'], kind: 'ucp', rate: 0.9 },
          { path: ['respFlow'], kind: 'profile', rate: 0.8 },
        ],
      ),
    },
  ],
};
