import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// VaultPay (Credential Provider), and ClearSettle (PSP · Acquirer).
const maya = (o = {}) =>
  box(92, 54, 'Maya', { icon: 'user', tone: 'slate', sub: 'chk_91 · $83', ...o });

const compass = (o = {}) =>
  box(92, 206, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const hearth = (o = {}) =>
  box(704, 206, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

const vaultpay = (o = {}) =>
  box(276, 322, 'VaultPay', { icon: 'key', tone: 'violet', sub: 'Credential Provider', ...o });

const clearsettle = (o = {}) =>
  box(530, 322, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'PSP · Acquirer', ...o });

const pciZone = (o = {}) =>
  zone(404, 314, 444, 108, 'PCI-DSS Level 1 Providers', { tone: 'violet', ...o });

const hGpay = (o = {}) =>
  box(286, 62, 'com.google.pay', { icon: 'file', tone: 'teal', sub: 'id: gpay_1 · spec', ...o });

const hShop = (o = {}) =>
  box(522, 62, 'dev.shopify.shop_pay', { icon: 'file', tone: 'teal', sub: 'id: sp_1 · spec', ...o });

const hBnpl = (o = {}) =>
  box(400, 142, 'com.clearsettle.bnpl', { icon: 'file', tone: 'teal', sub: 'id: bnpl_1 · spec', ...o });

export default {
  id: 'payment-trust-handlers',
  title: 'The Payment Trust Triangle & Payment Handlers',
  summary: 'How the 3-edge Trust Triangle, reverse-domain Payment Handlers, and one-way tokens keep PCI-DSS scope small.',
  minutes: 10,
  level: 'beginner',
  checks: {
    // Step 6 cites the literal 37-char capability ID `dev.ucp.common.payment.split_payments`.
    ignore: ['long-text@step 6'],
  },
  metrics: [
    { key: 'pci', label: 'PCI scope' },
    { key: 'edges', label: 'Trust edges' },
    { key: 'leaks', label: 'Echo leaks', better: 'lower' },
    { key: 'handlers', label: 'Handlers offered' },
  ],
  legend: ['token', 'ucp', 'sig', 'fail'],
  goals: [
    { text: 'Why raw PAN routing and echo leaks expand PCI-DSS scope', step: 2 },
    { text: 'How three bilateral edges form the Payment Trust Triangle', step: 3 },
    { text: 'Why Payment Handlers are specifications distinct from actors', step: 4 },
    { text: 'How Businesses dynamically filter handlers per checkout', step: 5 },
    { text: 'How Businesses resolve available_instruments for a checkout', step: 6 },
    { text: 'How one-way credentials eliminate echo leaks and keep PCI-DSS minimal', step: 8 },
  ],
  quiz: [
    {
      q: 'Compass wants to complete Maya’s <code>$83</code> Hearth &amp; Roam checkout (<code>chk_91</code>), but Compass has no acquiring contract with ClearSettle. How does UCP’s Trust Triangle enable settlement?',
      options: [
        'VaultPay transfers funds directly from Maya’s card to Compass, which pays ClearSettle over REST',
        'Compass acquires an opaque token from VaultPay and submits it to Hearth &amp; Roam, which settles via ClearSettle',
        'ClearSettle temporarily adds Compass as a sub-merchant inside Hearth &amp; Roam’s /.well-known/ucp profile',
        'Hearth &amp; Roam shares its private ClearSettle API key with Compass inside ucp.payment_handlers',
      ],
      answer: 1,
      why: 'In the Trust Triangle, Compass only needs a Platform ↔ Credential Provider flow with VaultPay to acquire an opaque token, while Hearth &amp; Roam keeps the bilateral contract and private API keys with ClearSettle to settle the charge.',
    },
    {
      q: 'Hearth &amp; Roam accepts Visa via two gateway accounts under the same specification family. Why must Compass include <code>handler_id</code> on the submitted payment instrument?',
      options: [
        'So VaultPay knows whether to charge Maya in USD or EUR before issuing a token',
        'So Compass can cache the handler configuration globally across every merchant store',
        'Because handler_id replaces the Business’s bilateral acquiring contract with ClearSettle',
        'So Hearth &amp; Roam knows which advertised handler instance and decryption key to use',
      ],
      answer: 3,
      why: 'A Payment Handler specification (named by reverse-domain syntax) is distinct from the runtime instance configuring it. Passing <code>handler_id</code> binds the submitted instrument to the exact advertised handler config, preventing key-confusion attacks.',
    },
    {
      q: 'Compass’s Platform Profile advertises <code>available_instruments</code> for <code>card</code> supporting Visa, Mastercard, Amex, and Discover. Hearth &amp; Roam’s Business Profile supports Visa and Mastercard, and <code>chk_91</code> filters out <code>com.clearsettle.bnpl</code>. What must Compass show Maya?',
      options: [
        'Only the handlers and resolved Visa/Mastercard instruments returned in chk_91’s response',
        'All four card brands from Compass’s Platform Profile plus BNPL from /.well-known/ucp',
        'Discover and BNPL alongside Visa, since Platform capabilities override Business limits',
        'Two instruments combined in one submission by default so Maya can split the $83 charge',
      ],
      answer: 0,
      why: 'Businesses dynamically filter <code>ucp.payment_handlers</code> per checkout and resolve authoritative <code>available_instruments</code> by intersecting Platform capabilities, merchant settings, and cart context. Submissions also require one instrument unless <code>dev.ucp.common.payment.split_payments</code> is active.',
    },
    {
      q: 'After Compass submits <code>POST /checkout-sessions/chk_91/complete</code> with VaultPay’s <code>tok_visa_91</code>, Hearth &amp; Roam echoes <code>credential.token</code> back in the <code>200 OK</code> body for Compass’s UI. Why does this violate UCP?',
      options: [
        'Echoing token breaks RFC 9421 because Content-Digest cannot hash strings containing underscores',
        'Echoing token forces VaultPay to re-run 3DS2 device data collection before ClearSettle captures',
        'Credentials flow Platform → Business only (ucp_response: "omit"); echoing leaks credentials and widens PCI-DSS scope',
        'The token must be returned inside ucp.map_order instead of payment.instruments[] on completion',
      ],
      answer: 2,
      why: 'Under UCP’s unidirectional credential rule, payment credentials travel Platform → Business only and <code>token</code> carries <code>ucp_response: "omit"</code>. Businesses must never echo credentials back in responses, keeping leaks at zero and PCI-DSS scope minimal.',
    },
  ],
  steps: [
    {
      short: 'Setup',
      chapter: 'setup',
      title: 'Compass and Hearth & Roam lack a direct payment bridge',
      body: [
        'Maya is ready to settle her <code>$83</code> (<code>8300</code> cents) Hearth &amp; Roam order in checkout session <code>chk_91</code> through Compass.',
        'Two structural gaps stand in the way. Compass (the Platform) holds no acquiring contract with ClearSettle, Hearth &amp; Roam’s Payment Service Provider.',
        'At the same time, Hearth &amp; Roam (the Business and Merchant of Record) does not hold Maya’s saved card in VaultPay, her Credential Provider.',
      ],
      callout: {
        kind: 'insight',
        text: 'Any AI Platform needs a way to pay thousands of Businesses without signing an acquiring contract with every merchant’s processor.',
      },
      metrics: { pci: 'pending', edges: 0, leaks: 0, handlers: 0 },
      scene: scene(
        {
          maya: maya(),
          compass: compass(),
          hearth: hearth(),
          vaultpay: vaultpay({ tags: [tag('holds Maya card', 'violet')] }),
          clearsettle: clearsettle({ tags: [tag('merchant acquirer', 'green')] }),
          gapPanel: panel(400, 444, 'Checkout chk_91 payment gap', [
            '# Maya buys chk_91 ($83 = 8300c)',
            '! Compass lacks ClearSettle contract',
            '! Hearth & Roam lacks Maya card',
            '> Need decoupled payment roles',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'pay $83', tone: 'slate' }),
          chkLink: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', style: 'dashed', label: 'chk_91 ($83)', tone: 'blue' }),
          toVault: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', style: 'dashed', label: 'Maya card?', tone: 'violet' }),
          toPsp: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', style: 'dashed', label: 'PSP keys only', tone: 'green' }),
        },
        [{ path: ['ask', 'chkLink'], kind: 'ucp', rate: 0.75 }],
      ),
    },
    {
      short: 'Raw PAN leak',
      chapter: 'problem',
      title: 'Routing raw PANs and echoing credentials expands PCI-DSS scope',
      body: [
        'Suppose Compass bridges the gap naively by collecting Maya’s raw 16-digit primary account number (FPAN) and CVC, then forwarding them through checkout APIs.',
        'Worse, Hearth &amp; Roam echoes payment credentials back in its checkout response. That drags both systems into full <span class="term">PCI-DSS</span> compliance: the Payment Card Industry Data Security Standard governing anyone who stores, processes, or transmits cardholder data.',
        'Both Compass and Hearth &amp; Roam fall into <code>SAQ-D full</code> scope with <code>1</code> credential echo leak. UCP’s <code>pan_credential.json</code> forbids raw PANs on checkout.',
      ],
      callout: {
        kind: 'warn',
        text: 'Raw PAN transit and echoed credentials expose both Platform and Business to full cardholder audits and credential leakage.',
      },
      changes: [
        '+ Raw PAN & echo leak risks panel',
        '~ Compass & Hearth & Roam flagged SAQ-D full',
        '− Checkout chk_91 payment gap panel',
        '~ PCI scope pending → SAQ-D full',
        '~ Echo leaks 0 → 1',
      ],
      metrics: { pci: { v: 'SAQ-D full', tone: 'bad' }, edges: 0, leaks: { v: 1, tone: 'bad' }, handlers: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'enters raw FPAN' }),
          compass: compass({ tone: 'red', state: 'hot', sub: 'handles raw PAN', tags: [tag('SAQ-D full', 'red')] }),
          hearth: hearth({ tone: 'red', state: 'hot', sub: 'echoes cred back', tags: [tag('SAQ-D full', 'red'), tag('leaks: 1', 'red')] }),
          vaultpay: vaultpay({ state: 'dim', sub: 'bypassed' }),
          clearsettle: clearsettle({ sub: 'receives raw PAN' }),
          panPanel: panel(400, 444, 'Raw PAN & echo leak risks', [
            '! Compass sends 16-digit PAN + CVC',
            '! Business echoes cred in response',
            '! Both enter SAQ-D full PCI-DSS',
            '# pan_credential forbidden at checkout',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'raw PAN', style: 'fail' }),
          rawSend: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, labelAt: 0.34, label: 'raw PAN + CVC', style: 'fail' }),
          echoBack: link('hearth', 'compass', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, labelAt: 0.66, label: 'echo leak (1)', style: 'fail' }),
          toPsp: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', label: 'raw charge', tone: 'red' }),
        },
        [
          { path: ['ask', 'rawSend', 'toPsp'], kind: 'fail', rate: 0.9 },
          { path: ['echoBack'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: '3 Trust Edges',
      chapter: 'solution',
      title: 'Three bilateral edges form the Payment Trust Triangle',
      body: [
        'UCP replaces raw PAN routing with the <span class="term">Trust Triangle</span>: three bilateral trust relationships that isolate card custody from AI shopping.',
        'Edge 1 connects Business ↔ CP/PSP (Hearth &amp; Roam ↔ ClearSettle/VaultPay) via legal contracts and private API keys. Edge 2 connects Platform ↔ CP (Compass ↔ VaultPay) through a tokenization UI or API, without Compass ever owning funds.',
        'Edge 3 connects Platform ↔ Business (Compass → Hearth &amp; Roam) by submitting an opaque token. Raw PANs leave Compass, though <code>1</code> response echo leak remains until one-way schema rules lock responses down.',
      ],
      callout: {
        kind: 'insight',
        text: 'Each actor trusts only its direct partners: Compass never becomes a payment processor, and ClearSettle never needs a contract with Compass.',
      },
      changes: [
        '+ PCI-DSS Level 1 Providers zone & 3 Bilateral Trust Edges panel',
        '+ Bilateral edges 1, 2, and 3 across the triangle',
        '− Raw PAN & echo leak risks panel',
        '~ PCI scope SAQ-D full → reduced',
        '~ Trust edges 0 → 3',
      ],
      metrics: { pci: { v: 'reduced', tone: 'warn' }, edges: 3, leaks: { v: 1, tone: 'bad' }, handlers: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'VaultPay user' }),
          compass: compass({ sub: 'Platform · no PAN', tags: [tag('not funds owner', 'blue')] }),
          hearth: hearth({ sub: 'Business · MoR', tags: [tag('API keys w/ PSP', 'orange')] }),
          pciZone: pciZone(),
          vaultpay: vaultpay(),
          clearsettle: clearsettle(),
          triPanel: panel(400, 444, '3 Bilateral Trust Edges', [
            '+ 1. Biz <-> CP/PSP (contract + keys)',
            '+ 2. Plat <-> CP (tokenize UI/API)',
            '+ 3. Plat -> Biz (opaque token)',
            '! Echo leaks: 1 until one-way rule',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'approves', tone: 'slate' }),
          edge1: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', heads: 'both', tone: 'green', label: '1. contract + keys' }),
          edge2: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', heads: 'both', tone: 'violet', label: '2. tokenize UI' }),
          edge3: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, labelAt: 0.34, tone: 'orange', label: '3. token / mandate' }),
          cpSettle: link('vaultpay', 'clearsettle', { fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'violet', label: 'vaulted' }),
          echoStill: link('hearth', 'compass', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, labelAt: 0.66, style: 'fail', label: 'echo leak (1)' }),
        },
        [
          { path: ['ask'], kind: 'ucp', rate: 0.7 },
          { path: ['edge2'], kind: 'token', bounce: true, back: 'token', rate: 0.8 },
          { path: ['edge3'], kind: 'token', rate: 0.8 },
          { path: ['edge1'], kind: 'sig', bounce: true, back: 'ucp', rate: 0.7 },
          { path: ['echoStill'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Handler specs',
      chapter: 'technique',
      title: 'Payment Handlers are specifications, not actors',
      body: [
        'To connect those three edges without custom adapters, Hearth &amp; Roam advertises <span class="term">Payment Handler</span> entries in its Business Profile. Each entry is a reverse-domain specification defining how payment instruments are configured, acquired, and processed.',
        'A Payment Handler is a specification (such as <code>com.google.pay</code>, <code>dev.shopify.shop_pay</code>, or <code>com.clearsettle.bnpl</code>), NOT an entity like VaultPay or ClearSettle. Each entry carries a namespace key, unique instance <code>id</code>, and <code>YYYY-MM-DD</code> <code>version</code>.',
        'Here, Hearth &amp; Roam’s <code>/.well-known/ucp</code> profile declares <code>3</code> handler specs. ClearSettle and VaultPay publish the spec, Hearth &amp; Roam sets merchant <code>config</code>, and Compass executes it using <code>handler_id</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Think of actors vs specs: VaultPay and ClearSettle are participants, while <code>com.google.pay</code> and <code>dev.shopify.shop_pay</code> are the wire blueprints they implement.',
      },
      changes: [
        '+ Handler specs: com.google.pay, dev.shopify.shop_pay, com.clearsettle.bnpl',
        '+ Specs vs actors & roles panel',
        '− 3 Bilateral Trust Edges panel',
        '~ Handlers offered 0 → 3',
      ],
      metrics: { pci: { v: 'reduced', tone: 'warn' }, edges: 3, leaks: { v: 1, tone: 'bad' }, handlers: 3 },
      scene: scene(
        {
          maya: maya({ sub: 'VaultPay user' }),
          hGpay: hGpay(),
          hShop: hShop(),
          hBnpl: hBnpl(),
          compass: compass({ sub: 'executes spec' }),
          hearth: hearth({ sub: 'supplies config' }),
          pciZone: pciZone(),
          vaultpay: vaultpay({ sub: 'defines spec · CP' }),
          clearsettle: clearsettle({ sub: 'defines spec · PSP' }),
          rolePanel: panel(400, 444, 'Specs vs actors & roles', [
            '+ Spec: reverse-DNS + id + version',
            '+ CP/PSP: publishes spec & schema',
            '+ Business: sets merchant config',
            '+ Platform: uses handler_id',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', fromShift: -30, toShift: -30, label: 'pay $83', tone: 'slate' }),
          pub1: link('hearth', 'hShop', { fromSide: 't', toSide: 'r', fromShift: 18, style: 'dashed', tone: 'teal', label: 'declares 3' }),
          pub2: link('hearth', 'hBnpl', { fromSide: 't', toSide: 'r', fromShift: -18, style: 'dashed', tone: 'teal' }),
          read1: link('hGpay', 'compass', { fromSide: 'b', toSide: 't', toShift: 30, labelAt: 0.35, style: 'dashed', tone: 'teal', label: 'reads spec' }),
          edge1: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', heads: 'both', tone: 'green', label: '1. keys' }),
          edge2: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', heads: 'both', tone: 'violet', label: '2. tokenize' }),
          edge3: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', tone: 'orange', label: '3. handler_id + tok' }),
        },
        [
          { path: ['pub1'], kind: 'ucp', rate: 0.65 },
          { path: ['read1'], kind: 'ucp', rate: 0.65 },
          { path: ['edge2'], kind: 'token', bounce: true, back: 'token', rate: 0.75 },
          { path: ['edge3'], kind: 'token', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Cart filter',
      chapter: 'technique',
      title: 'Businesses dynamically filter payment handlers per checkout',
      body: [
        'Hearth &amp; Roam’s <code>/.well-known/ucp</code> profile only declares the static superset of <code>3</code> payment handlers it supports storewide.',
        'When Compass creates checkout session <code>chk_91</code>, Hearth &amp; Roam inspects the <code>$83</code> cart, currency, and shipping region. It then dynamically filters <code>ucp.payment_handlers</code> in the checkout response.',
        'Suppose cart rules exclude <code>com.clearsettle.bnpl</code> on this order. Hearth &amp; Roam drops it and offers <code>2</code> handlers (<code>com.google.pay</code> and <code>dev.shopify.shop_pay</code>) with runtime <code>config</code> under <code>response_schema</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Profile declarations (<code>business_schema</code>) may be partial; checkout responses (<code>response_schema</code>) carry resolved runtime state for that exact session.',
      },
      changes: [
        '+ Per-checkout handler filtering panel',
        '~ com.clearsettle.bnpl filtered out for chk_91',
        '− Specs vs actors & roles panel',
        '~ Handlers offered 3 → 2',
      ],
      metrics: { pci: { v: 'reduced', tone: 'warn' }, edges: 3, leaks: { v: 1, tone: 'bad' }, handlers: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'chk_91 · $83' }),
          hGpay: hGpay({ sub: 'gpay_1 · active', tone: 'green' }),
          hShop: hShop({ sub: 'sp_1 · active', tone: 'green' }),
          hBnpl: hBnpl({ tone: 'red', state: 'down', sub: 'filtered out (cart)' }),
          compass: compass({ sub: 'reads chk_91' }),
          hearth: hearth({ sub: 'filters per cart' }),
          pciZone: pciZone(),
          vaultpay: vaultpay(),
          clearsettle: clearsettle(),
          filtPanel: panel(400, 444, 'Per-checkout handler filtering', [
            '+ Profile /.well-known/ucp: 3 specs',
            '! chk_91 drops clearsettle.bnpl',
            '+ Response ucp.payment_handlers: 2',
            '> Carries full response_schema',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'chk_91', tone: 'slate' }),
          postChk: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, labelAt: 0.22, label: 'POST /checkout', tone: 'blue' }),
          respChk: link('hearth', 'compass', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, labelAt: 0.66, label: '2 active handlers', tone: 'orange' }),
          dropBnpl: link('hearth', 'hBnpl', { fromSide: 't', toSide: 'r', fromShift: -18, style: 'fail', label: 'excluded' }),
          keepShop: link('hearth', 'hShop', { fromSide: 't', toSide: 'r', fromShift: 18, style: 'dashed', tone: 'green', label: 'eligible' }),
          edge1: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', heads: 'both', tone: 'green', label: '1. keys' }),
          edge2: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', heads: 'both', tone: 'violet', label: '2. tokenize' }),
        },
        [
          { path: ['postChk'], kind: 'ucp', rate: 0.7 },
          { path: ['respChk'], kind: 'ucp', rate: 0.85 },
          { path: ['dropBnpl'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Instruments',
      chapter: 'technique',
      title: 'Business resolves available_instruments and presentation order',
      body: [
        'Inside each offered handler, both Compass and Hearth &amp; Roam advertise <span class="term">available_instruments</span>: the array of accepted instrument types and standing constraints (such as card <code>brand</code>).',
        'Compass’s Platform Profile supports <code>card</code> across Visa, Mastercard, Amex, and Discover, while Hearth &amp; Roam’s merchant profile supports only Visa and Mastercard alongside <code>shop_pay</code>. On <code>chk_91</code>, Hearth &amp; Roam intersects both declarations with cart rules and returns the authoritative <code>available_instruments</code>.',
        'Hearth &amp; Roam also suggests presentation order via <code>map_order.payment_handlers</code>, and checkout accepts one instrument unless <code>dev.ucp.common.payment.split_payments</code> is active.',
      ],
      callout: {
        kind: 'insight',
        text: 'Platforms MUST treat <code>available_instruments</code> in the checkout response as authoritative and must not submit excluded card brands or types.',
      },
      changes: [
        '+ Checkout chk_91 & available_instruments resolution panel',
        '+ Resolved instrument tags on com.google.pay & dev.shopify.shop_pay',
        '− com.clearsettle.bnpl & Per-checkout handler filtering panel',
      ],
      metrics: { pci: { v: 'reduced', tone: 'warn' }, edges: 3, leaks: { v: 1, tone: 'bad' }, handlers: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'picks card' }),
          hGpay: hGpay({ sub: 'gpay_1 · card', tags: [tag('visa · mastercard', 'green')] }),
          hShop: hShop({ sub: 'sp_1 · wallet', tags: [tag('type: shop_pay', 'green')] }),
          compass: compass({ sub: 'visa, mc, amex, disc' }),
          chkNode: box(400, 206, 'Checkout chk_91', { icon: 'service', tone: 'orange', sub: 'resolves instruments' }),
          hearth: hearth({ sub: 'visa, mc, shop_pay' }),
          pciZone: pciZone(),
          vaultpay: vaultpay(),
          clearsettle: clearsettle(),
          instPanel: panel(400, 444, 'available_instruments resolution', [
            '> Plat: [visa, mc, amex, discover]',
            '> Biz:  [visa, mc] + [shop_pay]',
            '+ Card(visa, mc) + shop_pay',
            '# 1 inst unless split_payments',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'picks card', tone: 'slate' }),
          toChk: link('compass', 'chkNode', { fromSide: 'r', toSide: 'l', label: 'platform caps', tone: 'blue' }),
          fromBiz: link('hearth', 'chkNode', { fromSide: 'l', toSide: 'r', label: 'biz caps + order', tone: 'orange' }),
          toGpay: link('chkNode', 'hGpay', { fromSide: 't', toSide: 'b', fromShift: -24, style: 'dashed', tone: 'teal', label: 'card' }),
          toShop: link('chkNode', 'hShop', { fromSide: 't', toSide: 'b', fromShift: 24, style: 'dashed', tone: 'teal', label: 'wallet' }),
          edge2: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', heads: 'both', tone: 'violet', label: '2. tokenize' }),
          edge1: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', heads: 'both', tone: 'green', label: '1. settle' }),
        },
        [
          { path: ['toChk'], kind: 'ucp', rate: 0.7 },
          { path: ['fromBiz'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: '3-step flow',
      chapter: 'technique',
      title: 'The three-step payment lifecycle: Negotiation, Acquisition, Completion',
      body: [
        'With handlers resolved, settling Maya’s <code>$83</code> order runs a three-step payment lifecycle across the Trust Triangle.',
        'First, <b>Negotiation</b> (Business → Platform): Hearth &amp; Roam returns eligible <code>ucp.payment_handlers</code> and public <code>config</code> on <code>chk_91</code>. Second, <b>Acquisition</b> (Platform ↔ Credential Provider): Compass invokes VaultPay using the handler spec and Hearth &amp; Roam’s <code>config</code> to obtain a bound opaque token (<code>tok_visa_91</code>).',
        'Third, <b>Completion</b> (Platform → Business): Compass sends <code>POST /checkout-sessions/{id}/complete</code> with <code>payment.instruments[0]</code> (carrying <code>handler_id</code>), and Hearth &amp; Roam charges <code>$83</code> through ClearSettle.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>handler_id</code> lets Hearth &amp; Roam look up the exact ClearSettle or VaultPay credentials needed to decrypt or charge the instrument.',
      },
      changes: [
        '+ Negotiated Handlers box & 3-step payment lifecycle panel',
        '− com.google.pay, dev.shopify.shop_pay, Checkout chk_91 & available_instruments panel',
        '~ Numbered links show 1. Negotiate, 2. Acquire, 3. Complete',
      ],
      metrics: { pci: { v: 'reduced', tone: 'warn' }, edges: 3, leaks: { v: 1, tone: 'bad' }, handlers: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'confirms $83' }),
          negBox: box(400, 68, '1. Negotiate Handlers', { icon: 'file', tone: 'teal', sub: 'ucp.payment_handlers + config' }),
          compass: compass({ sub: '2. runs spec w/ CP' }),
          hearth: hearth({ sub: '3. captures via PSP', tags: [tag('echo unhandled', 'red')] }),
          pciZone: pciZone(),
          vaultpay: vaultpay({ sub: 'mints tok_visa_91' }),
          clearsettle: clearsettle({ sub: 'captures 8300¢' }),
          lifePanel: panel(400, 444, '3-step payment lifecycle', [
            '+ 1. Negotiate: Biz -> ucp.handlers',
            '+ 2. Acquire: Plat <-> VaultPay',
            '+ 3. Complete: POST -> Biz -> PSP',
            '! Response still lacks omit rule',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', fromShift: -30, toShift: -30, label: 'confirm', tone: 'slate' }),
          negOut: link('hearth', 'negBox', { fromSide: 't', toSide: 'r', tone: 'teal', label: '1. advertise' }),
          negIn: link('negBox', 'compass', { fromSide: 'b', toSide: 't', toShift: 30, labelAt: 0.35, tone: 'teal', label: 'handlers[2]' }),
          acq: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', heads: 'both', tone: 'violet', label: '2. acquire tok' }),
          comp: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, labelAt: 0.34, tone: 'orange', label: '3. POST /complete' }),
          echoWarn: link('hearth', 'compass', { fromSide: 'l', toSide: 'r', fromShift: 12, toShift: 12, labelAt: 0.66, style: 'fail', label: 'echo leak (1)' }),
          settle: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', heads: 'both', tone: 'green', label: 'charge $83' }),
        },
        [
          { path: ['negOut', 'negIn'], kind: 'ucp', rate: 0.7 },
          { path: ['acq'], kind: 'token', bounce: true, back: 'token', rate: 0.85 },
          { path: ['comp', 'settle'], kind: 'token', rate: 0.85 },
          { path: ['echoWarn'], kind: 'fail', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'One-way rule',
      chapter: 'technique',
      title: 'One-way credentials eliminate echo leaks and keep PCI-DSS minimal',
      body: [
        'UCP enforces a strict unidirectional credential rule: payment credentials flow <b>Platform → Business only</b>. In <code>checkout.json</code>, <code>payment</code> uses <code>ucp_request</code> (required on <code>complete</code>), while <code>token_credential.json</code> marks <code>token</code> with <code>ucp_response: "omit"</code>.',
        'Hearth &amp; Roam MUST NEVER echo credentials back in checkout responses or log tokens in plain text. That drops echo leaks from <code>1</code> to <code>0</code>.',
        'Compass submits only opaque or cryptogram-bound tokens, and Hearth &amp; Roam delegates card handling to VaultPay and ClearSettle. Both stay at <code>SAQ-A / minimal</code> PCI-DSS scope while VaultPay and ClearSettle hold Level 1.',
      ],
      callout: {
        kind: 'insight',
        text: 'Never echo, log, or re-emit submitted <code>credential</code> objects in Business responses: write-only ingress is what keeps PCI scope minimal.',
      },
      changes: [
        '+ One-Way Credential Gate & PCI-DSS scope by actor panel',
        '− 1. Negotiate Handlers & 3-step payment lifecycle panel',
        '~ Compass & Hearth & Roam reach SAQ-A / minimal',
        '~ PCI scope reduced → SAQ-A / minimal',
        '~ Echo leaks 1 → 0',
      ],
      metrics: { pci: { v: 'SAQ-A / minimal', tone: 'good' }, edges: 3, leaks: 0, handlers: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'paid $83 safely' }),
          compass: compass({ sub: 'opaque tok only', tags: [tag('SAQ-A / minimal', 'green')] }),
          gate: box(400, 206, 'One-Way Credential Gate', {
            icon: 'shield',
            tone: 'amber',
            sub: 'ucp_response: "omit"',
            tags: [tag('leaks: 0', 'green')],
          }),
          hearth: hearth({ sub: 'no echo · no log', tags: [tag('SAQ-A / minimal', 'green')] }),
          pciZone: pciZone(),
          vaultpay: vaultpay({ sub: 'Level 1 vault' }),
          clearsettle: clearsettle({ sub: 'Level 1 processor' }),
          pciPanel: panel(400, 444, 'PCI-DSS scope by actor', [
            '+ Platform: opaque tok -> SAQ-A',
            '+ Business: ucp_response "omit"',
            '+ CP / PSP: PCI-DSS Level 1 scope',
            '+ Echo leaks: 1 -> 0',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'receipt', tone: 'slate' }),
          acq: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', heads: 'both', tone: 'violet', label: '2. acquire tok' }),
          reqIn: link('compass', 'gate', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'violet', label: 'ucp_request' }),
          reqFwd: link('gate', 'hearth', { fromSide: 'r', toSide: 'l', fromShift: -12, toShift: -12, tone: 'violet', label: 'write-only tok' }),
          respOk: link('hearth', 'gate', { fromSide: 'l', toSide: 'r', fromShift: 14, toShift: 14, style: 'dashed', tone: 'green', label: 'status only' }),
          respOut: link('gate', 'compass', { fromSide: 'l', toSide: 'r', fromShift: 14, toShift: 14, style: 'dashed', tone: 'green', label: 'no token echo' }),
          settle: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', heads: 'both', tone: 'green', label: 'capture 8300¢' }),
        },
        [
          { path: ['acq'], kind: 'token', bounce: true, back: 'token', rate: 0.75 },
          { path: ['reqIn', 'reqFwd', 'settle'], kind: 'token', rate: 0.85 },
          { path: ['respOk', 'respOut'], kind: 'ucp', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Decoupled wires still require onboarding and per-checkout inspection',
      body: [
        'Decoupled payment handlers remove custom N×M payment APIs, yet two operational realities remain.',
        'First, commercial onboarding stays outside UCP: Hearth &amp; Roam still signs bilateral merchant agreements and passes risk checks. It also separates <code>TEST</code> vs <code>PRODUCTION</code> keys with ClearSettle and VaultPay.',
        'Second, Businesses filter <code>ucp.payment_handlers</code> and resolve <code>available_instruments</code> per cart. Compass MUST read them from every checkout response instead of caching profile handlers globally.',
      ],
      callout: {
        kind: 'warn',
        text: 'Submitting an outdated or excluded handler from a global profile cache causes Hearth &amp; Roam to reject completion with <code>payment_failed</code>.',
      },
      changes: [
        '+ Global Cache Trap box & Decoupled payment trade-offs panel',
        '− One-Way Credential Gate & PCI-DSS scope by actor panel',
        '~ ClearSettle bilateral onboarding highlighted',
      ],
      metrics: { pci: { v: 'SAQ-A / minimal', tone: 'good' }, edges: 3, leaks: 0, handlers: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'new cart later' }),
          cacheTrap: box(400, 68, 'Global Cache Trap', { icon: 'alert', tone: 'red', state: 'hot', sub: 'cached bnpl_1 across carts' }),
          compass: compass({ sub: 'must inspect chk_91' }),
          hearth: hearth({ sub: 'rejects stale id' }),
          pciZone: pciZone(),
          vaultpay: vaultpay(),
          clearsettle: clearsettle({ sub: 'outside UCP KYC' }),
          tradePanel: panel(400, 444, 'Decoupled payment trade-offs', [
            '! Biz<->PSP contract still required',
            '! Separate TEST vs PROD keys req',
            '! Global handler cache -> stale id',
            '+ Always read chk_91 response',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', fromShift: -30, toShift: -30, label: 'next cart', tone: 'slate' }),
          tryCache: link('compass', 'cacheTrap', { fromSide: 't', toSide: 'b', fromShift: 30, labelAt: 0.62, style: 'dashed', tone: 'amber', label: 'cached bnpl_1' }),
          failCache: link('cacheTrap', 'hearth', { fromSide: 'r', toSide: 't', style: 'fail', label: 'payment_failed' }),
          freshChk: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', tone: 'blue', label: 'read chk_91 handlers' }),
          edge2: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', heads: 'both', tone: 'violet', label: '2. tokenize' }),
          edge1: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', heads: 'both', tone: 'amber', label: '1. onboarding + keys' }),
        },
        [
          { path: ['tryCache', 'failCache'], kind: 'fail', rate: 0.7 },
          { path: ['freshChk'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
          { path: ['edge2'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: the Trust Triangle, Payment Handlers, and one-way tokens',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Trust Triangle:</b> Three bilateral edges (Business ↔ CP/PSP, Platform ↔ CP, Platform ↔ Business) settle Maya’s <code>$83</code> order without Platform acquiring contracts or raw PANs.</li>'
          + '<li><b>Handlers vs actors:</b> A <b>Payment Handler</b> (<code>com.google.pay</code>, <code>dev.shopify.shop_pay</code>) is a versioned reverse-domain spec with an <code>id</code>, distinct from CP/PSP actors; <code>handler_id</code> routes keys safely.</li>'
          + '<li><b>Dynamic filtering &amp; instruments:</b> Businesses filter <code>ucp.payment_handlers</code> per checkout and resolve authoritative <code>available_instruments</code> plus <code>map_order</code> hints.</li>'
          + '<li><b>Three-step lifecycle:</b> Negotiation (Business advertises handlers) → Acquisition (Platform acquires bound token) → Completion (<code>POST /checkout-sessions/{id}/complete</code> settles via Business → PSP).</li>'
          + '<li><b>One-way credentials:</b> Write-only tokens (<code>ucp_response: "omit"</code>, zero echo leaks) keep <b>PCI-DSS</b> scope <code>SAQ-A / minimal</code>, though PSP onboarding and per-checkout reads still apply.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Tokenization &amp; The Three Handler Archetypes</b>. How /tokenize and /detokenize work across Processor, Platform, and Encrypted Credential handlers.',
      },
      changes: [
        '+ Payment Handlers hub & v2026-08-25 payment summary panel',
        '− Global Cache Trap & Decoupled payment trade-offs panel',
      ],
      metrics: { pci: { v: 'SAQ-A / minimal', tone: 'good' }, edges: 3, leaks: 0, handlers: 2 },
      scene: scene(
        {
          maya: maya({ sub: 'chk_91 paid $83' }),
          handlerHub: box(400, 68, 'Payment Handlers', { icon: 'file', tone: 'teal', sub: 'specs · available_instruments' }),
          compass: compass({ sub: 'Platform', tags: [tag('SAQ-A / minimal', 'green')] }),
          hearth: hearth({ sub: 'Business · MoR', tags: [tag('SAQ-A / minimal', 'green')] }),
          pciZone: pciZone(),
          vaultpay: vaultpay({ sub: 'Level 1 CP' }),
          clearsettle: clearsettle({ sub: 'Level 1 PSP' }),
          recapPanel: panel(400, 444, 'v2026-08-25 payment summary', [
            '+ 3 bilateral Trust Triangle edges',
            '+ Handlers = specs; CP/PSP = actors',
            '+ Per-cart filter & instr resolve',
            '+ One-way creds -> 0 echo leaks',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', fromShift: -30, toShift: -30, label: '$83 settled', tone: 'slate' }),
          advSpec: link('hearth', 'handlerHub', { fromSide: 't', toSide: 'r', style: 'dashed', tone: 'teal', label: 'config + order' }),
          useSpec: link('handlerHub', 'compass', { fromSide: 'b', toSide: 't', toShift: 30, labelAt: 0.35, style: 'dashed', tone: 'teal', label: '2 handlers' }),
          edge2: link('compass', 'vaultpay', { fromSide: 'b', toSide: 'l', heads: 'both', tone: 'violet', label: '2. tokenize' }),
          edge3: link('compass', 'hearth', { fromSide: 'r', toSide: 'l', tone: 'orange', label: '3. one-way tok ->' }),
          edge1: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 'r', heads: 'both', tone: 'green', label: '1. settle 8300¢' }),
        },
        [
          { path: ['advSpec', 'useSpec'], kind: 'ucp', rate: 0.7 },
          { path: ['edge2'], kind: 'token', bounce: true, back: 'token', rate: 0.8 },
          { path: ['edge3', 'edge1'], kind: 'token', rate: 0.85 },
        ],
      ),
    },
  ],
};
