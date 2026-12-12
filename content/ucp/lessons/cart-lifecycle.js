import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// and ClearSettle (PSP) across Maya's multi-session basket flow (notes/ucp/plan.md).
const maya = (o = {}) =>
  box(95, 95, 'Maya', { icon: 'user', tone: 'slate', sub: 'Shopper', ...o });

const compass = (o = {}) =>
  box(95, 228, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const hearth = (o = {}) =>
  box(700, 195, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

export default {
  id: 'cart-lifecycle',
  title: 'Shopping Carts & Cart-to-Checkout Conversion',
  summary: 'Pre-checkout cart sessions, full PUT replacement, ECaP delegation, and idempotent cart_id conversion.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'pspCalls', label: 'Tax/PSP checks', better: 'lower' },
    { key: 'items', label: 'Cart items' },
    { key: 'lost', label: 'Lost items', better: 'lower' },
    { key: 'stage', label: 'Session stage' },
  ],
  legend: ['ucp', 'profile', 'query', 'fail'],
  goals: [
    { text: 'Why eager checkout creation triggers premature tax and PSP overhead', step: 2 },
    { text: 'How cart sessions isolate browsing across REST and MCP without payment state', step: 3 },
    { text: 'How cart line items, totals, actions, and multi-parent extensions compose', step: 4 },
    { text: 'How full PUT replacement and cancel idempotency protect multi-session edits', step: 5 },
    { text: 'How Embedded Cart Protocol delegates cart UI via ep.cart.* messages', step: 6 },
    { text: 'How cart-to-checkout conversion binds cart_id and surfaces drift recoverably', step: 7 },
  ],
  quiz: [
    {
      q: 'In Maya’s second session, <code>cart_hr_42</code> holds a kettle, 250 g of beans, and paper filters. Compass calls MCP <code>update_cart</code> with top-level <code>id: "cart_hr_42"</code> and <code>cart: { line_items: [filters_v2] }</code>, omitting the kettle and beans. What happens?',
      options: [
        'Hearth &amp; Roam merges filters_v2 onto the existing cart and keeps the kettle and beans untouched',
        'Hearth &amp; Roam replaces the entire cart with filters_v2 only, dropping the kettle and beans',
        'Hearth &amp; Roam rejects the call because update_cart requires cart.id inside the cart payload',
        'Hearth &amp; Roam returns HTTP 409 Conflict until Compass sends an Idempotency-Key inside line_items',
      ],
      answer: 1,
      why: '<code>update_cart</code> (<code>PUT /carts/{id}</code>) performs full replacement: the submitted payload replaces server state, so omitted items disappear. In MCP, <code>id</code> is a top-level argument and must be omitted from the <code>cart</code> object (whereas <code>cancel_cart</code> also requires <code>meta["idempotency-key"]</code>).',
    },
    {
      q: 'Compass converts <code>cart_hr_42</code> (3 items plus Maya’s loyalty eligibility) by calling <code>POST /checkout-sessions</code> with <code>{"cart_id": "cart_hr_42", "line_items": []}</code>, then retries with a new <code>Idempotency-Key</code> while <code>chk_88</code> stays <code>incomplete</code>. What must Hearth &amp; Roam do?',
      options: [
        'Overwrite the cart’s 3 items with the empty line_items array and spawn a second session chk_89',
        'Reject the conversion as unrecoverable because checkout payloads cannot pass an empty line_items array',
        'Initialize chk_88 from cart_hr_42 ignoring line_items: [], then return existing chk_88 on the retry',
        'Clear cart_hr_42 with not_found on creation, then fail the retry with capabilities_incompatible',
      ],
      answer: 2,
      why: 'During conversion, the Business must initialize checkout from the cart’s saved contents and ignore overlapping fields such as <code>line_items: []</code>. Conversion is idempotent per cart: as long as an incomplete checkout exists for <code>cart_hr_42</code>, Hearth &amp; Roam returns <code>chk_88</code> instead of creating duplicates.',
    },
    {
      q: 'Maya opens Hearth &amp; Roam’s embedded cart widget via <code>continue_url</code>. While an extension holds an active Action in <code>actions{}</code>, Maya changes her coffee beans from 250 g to 300 g. How does the cart respond?',
      options: [
        'Compass can still update line items while the Action waits, and the frame emits ep.cart.line_items.change with the full cart',
        'Hearth &amp; Roam blocks all cart updates with status: "requires_escalation" until the Action clears',
        'The embedded frame emits ec.totals.change with a delta patch of only the extra 50 g and omits buyer data',
        'Hearth &amp; Roam configures ClearSettle payment handlers inside the cart so ep.cart.complete places the order directly',
      ],
      answer: 0,
      why: 'Carts have binary existence (no checkout status lifecycle), so an outstanding Action gates only its own effect without blocking unrelated edits. Under Embedded Cart Protocol, <code>ep.cart.line_items.change</code> carries the full <code>cart</code> object, and <code>ep.cart.complete</code> hands off to checkout creation.',
    },
    {
      q: 'Between Maya’s 09:30 browse and 18:00 conversion, whole-bean coffee rises from <code>7200</code> to <code>7600</code> cents/kg and paper filters go out of stock. What must Hearth &amp; Roam return on conversion?',
      options: [
        'Honor the 09:30 cart’s 7200 cents/kg estimate as a price lock and silently delete the paper filters',
        'Delete both changed items from chk_88 and return HTTP 404 Not Found with an empty line_items array',
        'Fail cart_hr_42 with status: "error" and severity: "unrecoverable" because partial stock invalidates conversion',
        'Keep all 3 items visible with updated 7600 cents/kg pricing and a recoverable out_of_stock message on $.line_items[2]',
      ],
      answer: 3,
      why: 'Pre-checkout carts do not hold inventory or lock prices indefinitely, and Businesses must not silently drop stocked-out lines. Surfacing updated authoritative pricing plus an anchored <code>recoverable</code> error at <code>$.line_items[2]</code> preserves all 3 items (0 lost) so Compass can swap or remove the filters in-band.',
    },
  ],
  steps: [
    {
      short: 'Day browse',
      chapter: 'setup',
      title: 'Maya compares coffee gear across two sessions with Compass',
      body: [
        'At 09:30, Maya asks Compass to gather three Hearth &amp; Roam items for later. She picks a <code>6500</code>-cent kettle, <code>250 g</code> of beans (<code>1800</code> cents), and filters (<code>1200</code> cents).',
        'She plans to compare stores across the day and decide at 18:00. Nothing is ready for shipping quotes or card authorization yet.',
        'Compass needs a lightweight container that persists her picks between visits without starting payment processing.',
      ],
      callout: {
        kind: 'insight',
        text: 'Pre-purchase exploration needs saved line items and localized estimates before Maya commits to checkout.',
      },
      metrics: { pspCalls: 0, items: 0, lost: 0, stage: 'browsing' },
      scene: scene(
        {
          maya: maya({ sub: '09:30 · exploring' }),
          compass: compass({ sub: 'compares stores' }),
          browseBox: box(395, 195, 'Browse Stage', {
            icon: 'search',
            tone: 'teal',
            sub: 'catalog prices only',
            tags: [tag('no purchase intent', 'teal')],
          }),
          hearth: hearth({ sub: 'catalog · MoR' }),
          setupPanel: panel(400, 398, 'Maya’s morning gear picks', [
            '> Pour-Over Kettle:  6500c (x1)',
            '> Whole Beans 250g:  1800c',
            '> Paper Filters:     1200c (x1)',
            '# comparing stores until 18:00',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'save picks', fromSide: 'b', toSide: 't', tone: 'slate' }),
          probe: link('compass', 'browseBox', { label: 'catalog prices', style: 'dashed', tone: 'blue' }),
          toH: link('browseBox', 'hearth', { label: 'read catalog', style: 'dashed', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'probe', 'toH'], kind: 'query', bounce: true, back: 'profile', rate: 0.7 }],
      ),
    },
    {
      short: 'Eager chk',
      chapter: 'problem',
      title: 'Creating checkout on every tap triggers premature tax and PSP work',
      body: [
        'Without a cart capability, Compass calls <code>POST /checkout-sessions</code> (<code>dev.ucp.shopping.checkout</code>) as soon as Maya adds the kettle, then updates checkout for the coffee beans.',
        'Every browse edit triggers tax estimates, shipping quotes, ClearSettle Payment Service Provider handler setup, or stock holds: reaching <code>6</code> wasted tax and PSP checks.',
        'Worse, checkout sessions default to a 6-hour <code>expires_at</code> TTL. When Maya returns at 18:00 to pick filters, her <code>2</code> morning items have expired.',
      ],
      callout: {
        kind: 'warn',
        text: 'Checkout is built for purchase finalization: using it as a browsing scratchpad causes PSP churn, stock lock risks, and 6-hour expiry.',
      },
      changes: [
        '+ Eager Checkout, ClearSettle / Tax & Why eager checkout fails panel',
        '− Browse Stage & Maya’s morning gear picks panel',
        '~ Tax/PSP checks 0 → 6',
        '~ Cart items 0 → 1',
        '~ Lost items 0 → 2',
        '~ Session stage browsing → checkout?',
      ],
      metrics: {
        pspCalls: { v: 6, tone: 'bad' },
        items: 1,
        lost: { v: 2, tone: 'bad' },
        stage: { v: 'checkout?', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ sub: '09:30 -> 18:00' }),
          compass: compass({ sub: 'POST checkout' }),
          eagerBox: box(395, 112, 'Eager Checkout', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: '6h TTL · 2 lost',
          }),
          pspBox: box(395, 248, 'ClearSettle / Tax', {
            icon: 'bank',
            tone: 'red',
            sub: 'handler + tax churn',
            tags: [tag('6 wasted checks', 'red')],
          }),
          hearth: hearth({ sub: 'locks & TTL drop', state: 'down', tone: 'red' }),
          probPanel: panel(400, 398, 'Why eager checkout fails', [
            '! 6 tax + PSP handler calls',
            '! Risks premature stock holds',
            '! 6h checkout TTL drops 2 items',
            '! Only 1 evening item left',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'browse taps', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toChk: link('compass', 'eagerBox', { label: 'create/update', fromSide: 'r', toSide: 'l', mid: 0.4, tone: 'blue' }),
          toPsp: link('eagerBox', 'pspBox', { label: '6 checks', fromSide: 'b', toSide: 't', style: 'fail' }),
          toH: link('eagerBox', 'hearth', { label: 'expired TTL', fromSide: 'r', toSide: 'l', style: 'fail' }),
        },
        [
          { path: ['ask', 'toChk', 'toPsp'], kind: 'fail', rate: 0.9 },
          { path: ['toChk', 'toH'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Cart CRUD',
      chapter: 'solution',
      title: 'dev.ucp.shopping.cart stores baskets without payment or tax finality',
      body: [
        'Hearth &amp; Roam exposes <code>dev.ucp.shopping.cart</code> for a lightweight <span class="term">cart session</span>: a mutable container holding items, context, and estimates before payment or tax finality.',
        'Compass manages <code>cart_hr_42</code> via REST (<code>POST /carts</code> returning <code>201</code>, <code>GET /carts/{id}</code>, <code>PUT /carts/{id}</code>, <code>POST /carts/{id}/cancel</code>) or MCP (<code>create_cart</code>, <code>get_cart</code>, <code>update_cart</code>, <code>cancel_cart</code>).',
        'Because carts omit payment handlers and fulfillment options, Tax/PSP checks drop to <code>0</code> while all <code>3</code> items persist across both sessions.',
      ],
      callout: {
        kind: 'tip',
        text: 'Cart state is binary (exists or <code>not_found</code>). If every item on <code>create_cart</code> is out of stock, the Business may return <code>ucp.status: "error"</code> with no <code>id</code>.',
      },
      changes: [
        '+ Cart Service & Cart REST & MCP operations panel',
        '− Eager Checkout & Why eager checkout fails panel',
        '~ Tax/PSP checks 6 → 0',
        '~ Cart items 1 → 3',
        '~ Lost items 2 → 0',
        '~ Session stage checkout? → cart_hr_42',
      ],
      metrics: {
        pspCalls: { v: 0, tone: 'good' },
        items: 3,
        lost: { v: 0, tone: 'good' },
        stage: 'cart_hr_42',
      },
      scene: scene(
        {
          maya: maya({ sub: '09:30 + 18:00' }),
          compass: compass({ sub: 'REST or MCP' }),
          cartSvc: box(395, 112, 'Cart Service', {
            icon: 'service',
            tone: 'teal',
            sub: 'dev.ucp.shopping.cart',
          }),
          pspBox: box(395, 248, 'ClearSettle / Tax', {
            icon: 'bank',
            tone: 'slate',
            state: 'dim',
            sub: 'not called yet',
            tags: [tag('0 tax/PSP checks', 'green')],
          }),
          hearth: hearth({ sub: 'cart_hr_42 · 3 items' }),
          crudPanel: panel(400, 398, 'Cart REST & MCP operations', [
            '+ POST /carts        (create_cart)',
            '+ GET  /carts/{id}   (get_cart)',
            '+ PUT  /carts/{id}   (update_cart)',
            '+ POST .../cancel    (cancel_cart)',
            '# no payment, no fulfillment',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: '2 visits', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toCart: link('compass', 'cartSvc', { label: 'POST /carts', fromSide: 'r', toSide: 'l', mid: 0.4, tone: 'blue' }),
          skipPsp: link('cartSvc', 'pspBox', { label: 'skipped', fromSide: 'b', toSide: 't', style: 'off', tone: 'slate' }),
          cartToH: link('cartSvc', 'hearth', { label: '201 cart_hr_42', fromSide: 'r', toSide: 'l', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['ask', 'toCart', 'cartToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Cart schema',
      chapter: 'technique',
      title: 'Line items, estimated totals, actions, and extensions compose cleanly',
      body: [
        'Inside <code>cart_hr_42</code>, <code>line_items[]</code> reuses checkout’s shape: kettle (<code>1</code>) and filters (<code>1</code>) default to <code>each</code>. Coffee sends integer <code>quantity: 250</code> with <code>item.quantity_unit</code> (<code>KGM</code>, <code>scale: 3</code>) for <code>1800</code> cents.',
        '<code>totals[]</code> gives an estimated <code>9500</code>-cent subtotal before final tax, alongside <code>context</code>, <code>continue_url</code>, <code>messages[]</code>, and response-only <code>actions{}</code>.',
        'Three multi-parent extensions augment both Cart and Checkout via <code>allOf</code>: <code>dev.ucp.shopping.discount</code>, <code>dev.ucp.common.loyalty</code>, and <code>dev.ucp.shopping.buyer_consent</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'An outstanding Action in <code>actions{}</code> gates only its own effect: because carts have no status lifecycle, Compass can keep editing items.',
      },
      changes: [
        '+ Cart Payload zone, Core Cart, Multi-Parent Ext & Cart fields & extensions panel',
        '− Cart Service, ClearSettle / Tax & Cart REST & MCP operations panel',
        '~ Session stage cart_hr_42 → extended',
      ],
      metrics: { pspCalls: 0, items: 3, lost: 0, stage: 'extended' },
      scene: scene(
        {
          maya: maya({ sub: '3 items · 9500¢' }),
          compass: compass({ sub: 'context + codes' }),
          cartZone: zone(395, 168, 286, 244, 'Cart Payload · cart_hr_42', {
            tone: 'teal',
            sub: 'allOf',
          }),
          coreCart: box(395, 114, 'Core Cart', {
            icon: 'file',
            tone: 'teal',
            sub: 'line_items · totals · actions',
          }),
          extCart: box(395, 224, 'Multi-Parent Ext', {
            icon: 'layers',
            tone: 'blue',
            sub: 'discount · loyalty · consent',
          }),
          hearth: hearth({ sub: '9500¢ est subtotal' }),
          schemaPanel: panel(400, 405, 'Cart fields & extensions', [
            '+ line_items[1]: qty 250 (KGM)',
            '+ totals: est subtotal 9500c',
            '+ actions{}, continue_url, msg[]',
            '+ discount, loyalty, consent',
            '# fulfillment waits for checkout',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'ROAST10', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toCore: link('compass', 'coreCart', { label: 'items + ctx', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.3, tone: 'blue' }),
          toExt: link('compass', 'extCart', { label: 'extensions', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.3, tone: 'teal' }),
          coreToH: link('coreCart', 'hearth', { label: 'est totals', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.65, tone: 'teal', heads: 'both' }),
          extToH: link('extCart', 'hearth', { label: 'discounts', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.65, tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['ask', 'toCore', 'coreToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['toExt', 'extToH'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'PUT & cancel',
      chapter: 'technique',
      title: 'Full PUT replacement and idempotent cancel guard multi-session edits',
      body: [
        'At 13:15, Maya opens another device, reloads <code>cart_hr_42</code> via <code>GET /carts/cart_hr_42</code>, and swaps her paper filters.',
        '<code>PUT /carts/{id}</code> (MCP <code>update_cart</code>) enforces full replacement: Compass must send the entire <code>line_items[]</code> array and <code>context</code> because omitted items vanish. Over MCP, <code>id</code> sits at top level and must be omitted inside <code>cart</code>.',
        'Canceling via <code>POST /carts/{id}/cancel</code> or MCP <code>cancel_cart</code> requires an <code>Idempotency-Key</code> (<code>idempotency-key</code> in MCP <code>meta</code>) and returns the final snapshot before subsequent reads return <code>not_found</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never treat <code>PUT /carts/{id}</code> as a partial patch. Sending only the updated filter pack removes Maya’s kettle and beans.',
      },
      changes: [
        '+ Edit & Retry Guard & PUT replacement vs cancel rules panel',
        '− Cart Payload zone, Core Cart, Multi-Parent Ext & Cart fields & extensions panel',
        '~ Session stage extended → put_sync',
      ],
      metrics: { pspCalls: 0, items: 3, lost: 0, stage: 'put_sync' },
      scene: scene(
        {
          maya: maya({ sub: '13:15 · session 2' }),
          compass: compass({ sub: 'GET -> full PUT' }),
          putGuard: box(395, 195, 'Edit & Retry Guard', {
            icon: 'shield',
            tone: 'amber',
            sub: 'full PUT · Idempotency-Key',
            tags: [tag('3 items preserved', 'green'), tag('409 on mismatch', 'amber')],
          }),
          hearth: hearth({ sub: 'cart_hr_42 · replaced' }),
          putPanel: panel(400, 398, 'PUT replacement vs cancel rules', [
            '+ PUT /carts/{id}: full state',
            '+ MCP update_cart: top-level id',
            '+ cancel_cart: idempotency-key',
            '# canceled -> later not_found',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'swap filters', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toGuard: link('compass', 'putGuard', { label: 'PUT 3 items', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          guardToH: link('putGuard', 'hearth', { label: 'full replace', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'toGuard', 'guardToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'ECaP UI',
      chapter: 'technique',
      title: 'Embedded Cart Protocol (ep.cart.*) delegates custom cart UI in-frame',
      body: [
        'Maya wants to add a custom roast gift note inside Hearth &amp; Roam’s storefront widget. When the profile advertises <code>transport: "embedded"</code> and the cart includes <code>config.delegate</code>, Compass embeds <code>continue_url</code> with <code>ep_version</code> and <code>ep_cart_delegate</code>.',
        'The iframe opens JSON-RPC 2.0 via <code>ep.cart.ready</code>, renders on <code>ep.cart.start</code>, and streams full-cart notifications: <code>ep.cart.line_items.change</code>, <code>ep.cart.buyer.change</code>, and <code>ep.cart.messages.change</code>.',
        'When Maya confirms her basket, <code>ep.cart.complete</code> signals readiness to transition to checkout.',
      ],
      callout: {
        kind: 'tip',
        text: 'ECaP follows Embedded Protocol’s pattern: notifications omit <code>id</code>, carry the full <code>cart</code> object, and fall back to external <code>continue_url</code> if unsupported.',
      },
      changes: [
        '+ ECaP Bridge, Sandboxed Frame zone & ep.cart.* JSON-RPC 2.0 flow panel',
        '− Edit & Retry Guard & PUT replacement vs cancel rules panel',
        '~ Session stage put_sync → ep_cart_ui',
      ],
      metrics: { pspCalls: 0, items: 3, lost: 0, stage: 'ep_cart_ui' },
      scene: scene(
        {
          maya: maya({ sub: 'custom gift note' }),
          compass: compass({ sub: 'ECaP Host' }),
          ecapBridge: box(395, 195, 'ECaP Bridge', {
            icon: 'connector',
            tone: 'teal',
            sub: 'JSON-RPC 2.0 · ep.cart.*',
          }),
          epZone: zone(676, 190, 236, 196, 'Sandboxed Frame', {
            tone: 'teal',
            sub: 'credentialless',
          }),
          hearth: hearth({
            x: 676,
            y: 195,
            sub: 'ECaP iframe UI',
            tags: [tag('ep.cart.complete', 'green')],
          }),
          ecapPanel: panel(400, 398, 'ep.cart.* JSON-RPC 2.0 flow', [
            '> ep.cart.ready (delegate + auth)',
            '> ep.cart.start (full cart UI)',
            '+ ep.cart.*.change (full cart)',
            '+ ep.cart.complete -> checkout',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'edit gift note', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toBridge: link('compass', 'ecapBridge', { label: 'ep_version', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          toFrame: link('ecapBridge', 'hearth', { label: 'ep.cart.*', fromSide: 'r', toSide: 'l', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['ask', 'toBridge', 'toFrame'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.85 }],
      ),
    },
    {
      short: 'Convert ID',
      chapter: 'technique',
      title: 'Cart-to-checkout conversion binds cart_id into checkout cleanly',
      body: [
        'At 18:00, Maya taps “Check out”. Compass triggers <span class="term">cart-to-checkout conversion</span>, sending <code>POST /checkout-sessions</code> (or MCP <code>create_checkout</code>) with <code>{"cart_id": "cart_hr_42", "line_items": []}</code>.',
        'Hearth &amp; Roam initializes checkout <code>chk_88</code> from the cart’s saved <code>line_items</code>, <code>context</code>, and <code>buyer</code> while ignoring overlapping payload fields. Reusing <code>cart_hr_42</code> while <code>chk_88</code> stays incomplete idempotently returns <code>chk_88</code>.',
        'Now ClearSettle payment handlers, fulfillment negotiation, and tax finality begin cleanly at <code>2</code> Tax/PSP checks.',
      ],
      callout: {
        kind: 'insight',
        text: 'While checkout is active, edits reflect back to <code>cart_hr_42</code> for storefront recovery; after completion, the Business may clear the cart to return <code>not_found</code>.',
      },
      changes: [
        '+ Cart Store, Checkout Engine, ClearSettle / Tax & Cart-to-checkout conversion panel',
        '− ECaP Bridge, Sandboxed Frame zone & ep.cart.* JSON-RPC 2.0 flow panel',
        '~ Tax/PSP checks 0 → 2',
        '~ Session stage ep_cart_ui → checkout',
      ],
      metrics: {
        pspCalls: 2,
        items: 3,
        lost: 0,
        stage: { v: 'checkout', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: '18:00 · buy now' }),
          compass: compass({ sub: 'cart_id: cart_hr_42' }),
          cartStore: box(395, 96, 'Cart Store', {
            icon: 'db',
            tone: 'violet',
            sub: 'cart_hr_42 · linked',
          }),
          chkEngine: box(395, 228, 'Checkout Engine', {
            icon: 'service',
            tone: 'orange',
            sub: 'chk_88 · handlers + tax',
          }),
          pspBox: box(700, 96, 'ClearSettle / Tax', {
            icon: 'bank',
            tone: 'green',
            sub: '2 checks · active',
          }),
          hearth: hearth({ y: 228, sub: 'chk_88 · MoR' }),
          convPanel: panel(400, 398, 'Cart-to-checkout conversion', [
            '> POST /checkout-sessions',
            '  { "cart_id": "cart_hr_42",',
            '    "line_items": [] }',
            '+ Idempotent if chk_88 incomplete',
            '+ Edits sync back until completed',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'check out', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toChk: link('compass', 'chkEngine', { label: 'cart_id', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          pullCart: link('cartStore', 'chkEngine', { label: 'linked sync', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'violet', heads: 'both' }),
          chkToH: link('chkEngine', 'hearth', { label: 'chk_88 state', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
          hToPsp: link('hearth', 'pspBox', { label: 'tax + PSP', fromSide: 't', toSide: 'b', tone: 'green', heads: 'both' }),
        },
        [
          { path: ['ask', 'toChk', 'chkToH', 'hToPsp'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['pullCart'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Drift & OOS',
      chapter: 'problem',
      title: 'Stale prices and stockouts surface recoverably rather than dropping items',
      body: [
        'Between morning browse and 18:00 conversion, whole-bean coffee rose from <code>7200</code> to <code>7600</code> cents/kg (<code>1900</code> cents for <code>250 g</code>), and paper filters sold out.',
        'Because carts hold no lock, Hearth &amp; Roam applies authoritative pricing (<code>9600</code> cents across items) instead of stale estimates. It also refuses to drop filters silently.',
        'Instead, <code>chk_88</code> keeps all <code>3</code> items visible (<code>0</code> lost) and emits anchored <code>messages[]</code> at <code>$.line_items[1]</code> and <code>$.line_items[2]</code> (<code>out_of_stock</code>, <code>recoverable</code>).',
      ],
      callout: {
        kind: 'warn',
        text: 'Never silently erase stocked-out items during conversion. Return anchored recoverable messages so Compass can swap or remove them explicitly.',
      },
      changes: [
        '+ Drift Revalidator & Conversion drift & messages[] panel',
        '− Cart Store, Checkout Engine, ClearSettle / Tax & Cart-to-checkout conversion panel',
        '~ Session stage checkout → drift_fix',
      ],
      metrics: {
        pspCalls: 2,
        items: 3,
        lost: { v: 0, tone: 'good' },
        stage: { v: 'drift_fix', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'sees 3 items' }),
          compass: compass({ sub: 'fixes line_items[2]' }),
          driftGate: box(395, 195, 'Drift Revalidator', {
            icon: 'alert',
            tone: 'amber',
            state: 'hot',
            sub: 'price + stock check',
            tags: [tag('0 lost items', 'green'), tag('recoverable', 'amber')],
          }),
          hearth: hearth({ y: 195, sub: 'chk_88 · incomplete' }),
          driftPanel: panel(400, 398, 'Conversion drift & messages[]', [
            '~ $.line_items[1]: 1800c -> 1900c',
            '! $.line_items[2]: out_of_stock',
            '  severity: "recoverable"',
            '+ all 3 items kept (0 lost)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'swap filters', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toDrift: link('compass', 'driftGate', { label: 'cart_hr_42', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          toH: link('driftGate', 'hearth', { label: 'reprice + check', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'toDrift', 'toH'], kind: 'ucp', bounce: true, back: 'fail', rate: 0.8 }],
      ),
    },
    {
      short: 'No locks',
      chapter: 'tradeoff',
      title: 'Carts hold no stock locks and add one hop for single-SKU impulse buys',
      body: [
        'Pre-checkout carts trade away inventory reservations and guaranteed promo stock until checkout creation or completion.',
        'They also add an extra round trip when Maya already wants one item right away: creating a cart just to convert it slows one-tap purchases.',
        'For impulse buys like a lone <code>6500</code>-cent kettle, Compass can skip <code>dev.ucp.shopping.cart</code> and call <code>POST /checkout-sessions</code> directly with <code>1</code> item.',
      ],
      callout: {
        kind: 'tip',
        text: 'Use Cart for multi-session exploration and comparisons; skip straight to Checkout (or a permalink) when purchase intent is immediate.',
      },
      changes: [
        '+ Multi-Session Cart, Direct Checkout & Cart vs direct Checkout panel',
        '− Drift Revalidator & Conversion drift & messages[] panel',
        '~ Tax/PSP checks 2 → 1',
        '~ Cart items 3 → 1',
        '~ Session stage drift_fix → direct_chk',
      ],
      metrics: { pspCalls: 1, items: 1, lost: 0, stage: 'direct_chk' },
      scene: scene(
        {
          maya: maya({ sub: 'impulse buy' }),
          compass: compass({ sub: 'skips /carts' }),
          cartPath: box(395, 108, 'Multi-Session Cart', {
            icon: 'layers',
            tone: 'slate',
            state: 'dim',
            sub: 'no stock lock · +1 RTT',
          }),
          directPath: box(395, 238, 'Direct Checkout', {
            icon: 'zap',
            tone: 'orange',
            sub: 'POST /checkout-sessions · 1 SKU',
            tags: [tag('0 extra hops', 'green')],
          }),
          hearth: hearth({ sub: 'chk_99 · 1 item' }),
          tradePanel: panel(400, 398, 'Cart vs direct Checkout', [
            '+ Cart: multi-session, 0 PSP churn',
            '! Cart: no stock lock, +1 RTT',
            '+ Direct: 1-SKU skips /carts',
            '# permalink: 0-RTT web handoffs',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'buy kettle now', fromSide: 'b', toSide: 't', tone: 'slate' }),
          viaCart: link('compass', 'cartPath', { label: '2 hops', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, style: 'off', tone: 'slate' }),
          cartDone: link('cartPath', 'hearth', { label: 'convert', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.65, style: 'off', tone: 'slate' }),
          viaDirect: link('compass', 'directPath', { label: '1 SKU', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, tone: 'blue' }),
          directDone: link('directPath', 'hearth', { label: 'direct POST', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.65, tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'viaDirect', 'directDone'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: shopping carts and cart-to-checkout conversion',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Pre-checkout isolation:</b> <code>dev.ucp.shopping.cart</code> exposes REST (<code>/carts</code>) and MCP CRUD with binary status and no payment or tax finality.</li>'
          + '<li><b>Schema &amp; extensions:</b> Cart reuses <code>line_items[]</code>, estimated <code>totals[]</code>, <code>context</code>, <code>actions{}</code>, <code>continue_url</code>, and <code>discount</code>, <code>loyalty</code>, and <code>buyer_consent</code>.</li>'
          + '<li><b>PUT &amp; ECaP rules:</b> <code>update_cart</code> replaces full state, <code>cancel_cart</code> requires <code>Idempotency-Key</code>, and <code>ep.cart.*</code> delegates UI via <code>ep.cart.ready</code> and <code>ep.cart.complete</code>.</li>'
          + '<li><b>Idempotent conversion:</b> Passing <code>cart_id</code> to <code>create_checkout</code> loads cart contents, ignores overlapping fields, and reuses existing incomplete checkouts.</li>'
          + '<li><b>Drift &amp; direct entry:</b> Conversion surfaces <code>recoverable</code> messages rather than silent drops; single-SKU buys can skip straight to checkout.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>The Checkout State Machine &amp; Error Severities</b>. Driving checkout from incomplete and requires_escalation through ready_for_complete to completed.',
      },
      changes: [
        '+ Cart Lifecycle Hub & v2026-08-25 cart checklist panel',
        '− Multi-Session Cart, Direct Checkout & Cart vs direct Checkout panel',
        '~ Tax/PSP checks 1 → 0',
        '~ Cart items 1 → 3',
        '~ Session stage direct_chk → ready',
      ],
      metrics: {
        pspCalls: { v: 0, tone: 'good' },
        items: 3,
        lost: { v: 0, tone: 'good' },
        stage: { v: 'ready', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: '3 items saved' }),
          compass: compass({ sub: 'REST / MCP / ECaP' }),
          cartHub: box(395, 195, 'Cart Lifecycle Hub', {
            icon: 'merge',
            tone: 'teal',
            sub: 'cart -> cart_id -> checkout',
            tags: [tag('0 lost items', 'green'), tag('v2026-08-25', 'teal')],
          }),
          hearth: hearth({ sub: 'cart_hr_42 -> chk_88' }),
          recapPanel: panel(400, 398, 'v2026-08-25 cart checklist', [
            '+ /carts CRUD (0 PSP browsing)',
            '+ full PUT & cancel idempotency',
            '+ ep.cart.* UI -> cart_id convert',
            '+ recoverable drift (0 lost)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'intent ready', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toHub: link('compass', 'cartHub', { label: 'browse -> buy', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          hubToH: link('cartHub', 'hearth', { label: 'cart_id', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'toHub', 'hubToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
  ],
};
