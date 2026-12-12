import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform), Hearth & Roam (Business), and the shopping capability
// tree inside the Capability Graph zone. Keeping node IDs fixed lets nodes slide
// and update smoothly across steps without flickering.
const compass = (o = {}) => box(95, 78, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform Profile', ...o });
const hearth = (o = {}) => box(95, 224, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business Profile', ...o });

const capCart = (o = {}) => box(380, 88, 'shopping.cart', { icon: 'layers', tone: 'teal', sub: '2026-08-25 · root', ...o });
const capCheckout = (o = {}) => box(380, 220, 'shopping.checkout', { icon: 'layers', tone: 'teal', sub: '2026-08-25 · root', ...o });
const capDiscount = (o = {}) => box(680, 88, 'shopping.discount', { icon: 'layers', tone: 'teal', sub: '2026-08-25 · ext', ...o });
const capFulfillment = (o = {}) => box(680, 212, 'shopping.fulfillment', { icon: 'truck', tone: 'teal', sub: '2026-08-25 · ext', ...o });
const capGiftwrap = (o = {}) => box(680, 362, 'giftwrap', { icon: 'box', tone: 'orange', sub: '2026-05-01 · vendor', ...o });

const graphZone = (label, o = {}) => zone(536, 222, 514, 404, label, { tone: 'blue', ...o });
const infoPanel = (title, lines, o = {}) => panel(130, 418, title, lines, o);

const step1Scene = scene(
  {
    compass: compass({ y: 115, sub: 'Platform (4 caps)' }),
    hearth: hearth({ y: 325, sub: 'Business (7 caps)' }),
    compassList: panel(525, 115, 'Compass Platform Profile (4)', [
      '+ dev.ucp.shopping.cart',
      '+ dev.ucp.shopping.fulfillment',
      '+ dev.ucp.shopping.discount',
      '+ com.hearthandroam.giftwrap',
    ]),
    hearthList: panel(525, 325, 'Hearth & Roam Profile (7)', [
      '+ checkout · cart · fulfillment',
      '+ discount · common.loyalty',
      '+ common.payment.ap2_mandate',
      '+ com.hearthandroam.giftwrap',
      '# 7 Business vs 4 Platform caps',
    ]),
  },
  {
    pubC: link('compass', 'compassList', { label: 'advertises 4', style: 'dashed', tone: 'blue' }),
    pubH: link('hearth', 'hearthList', { label: 'advertises 7', style: 'dashed', tone: 'orange' }),
  },
  [
    { path: ['pubC'], kind: 'profile', rate: 0.7 },
    { path: ['pubH'], kind: 'profile', rate: 0.7 },
  ],
);

const step2Scene = scene(
  {
    compass: compass({ y: 115, sub: 'expects 4 caps', tags: [tag('validation error', 'red')] }),
    hearth: hearth({ y: 325, sub: 'sends all 7 blindly' }),
    driftPanel: panel(525, 220, 'Un-negotiated payload drift', [
      '+ cart, fulfillment, discount',
      '+ giftwrap (present in both)',
      '! checkout:    unknown to client',
      '! loyalty:     unknown to client',
      '! ap2_mandate: unknown to client',
      '# 3 unshared capability blocks',
    ]),
  },
  {
    sendAll: link('hearth', 'driftPanel', { label: '7-cap payload', tone: 'orange', mid: 0.35, labelAt: 0.72 }),
    rejectDrift: link('driftPanel', 'compass', { label: '3 drift blocks', style: 'fail', mid: 0.35, labelAt: 0.72 }),
  },
  [
    { path: ['sendAll'], kind: 'ucp', rate: 0.8 },
    { path: ['rejectDrift'], kind: 'fail', rate: 0.9 },
  ],
);

const step3Scene = scene(
  {
    compass: compass({ sub: 'Platform (4 caps)' }),
    hearth: hearth({ sub: 'Business (7 caps)' }),
    graph: graphZone('Step 1: Name intersection'),
    capCart: capCart({ sub: 'matched by name' }),
    capDiscount: capDiscount({ sub: 'matched by name' }),
    capFulfillment: capFulfillment({ sub: 'matched by name' }),
    capGiftwrap: capGiftwrap({ sub: 'matched by name' }),
    algo: infoPanel('Name intersection (Step 1)', [
      '+ 4 mutual capability names',
      '- checkout    (not in Compass)',
      '- loyalty     (not in Compass)',
      '- ap2_mandate (not in Compass)',
      '# drift drops to 0 immediately',
    ]),
  },
  {
    cToCart: link('compass', 'capCart', { label: 'name match', tone: 'blue', fromSide: 'r', toSide: 'l', toShift: -10 }),
    hToCart: link('hearth', 'capCart', { label: '7 -> 4 match', tone: 'orange', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 10, mid: 0.55, labelAt: 0.25 }),
    cartToDisc: link('capCart', 'capDiscount', { style: 'dashed', tone: 'slate', label: 'candidate' }),
    hToFul: link('hearth', 'capFulfillment', { style: 'dashed', tone: 'orange', fromSide: 'r', fromShift: 10 }),
    fulToGift: link('capFulfillment', 'capGiftwrap', { style: 'dashed', tone: 'slate' }),
  },
  [
    { path: ['cToCart'], kind: 'profile', rate: 0.7 },
    { path: ['hToCart'], kind: 'profile', rate: 0.7 },
    { path: ['hToFul'], kind: 'profile', rate: 0.5 },
  ],
);

const step4Scene = scene(
  {
    compass: compass({ sub: 'Platform (4 caps)' }),
    hearth: hearth({ sub: 'Business (7 caps)' }),
    graph: graphZone('Step 2: Exact version match'),
    capCart: capCart({ sub: 'exact: 2026-08-25' }),
    capDiscount: capDiscount({ sub: 'exact: 2026-08-25' }),
    capFulfillment: capFulfillment({ sub: 'exact: 2026-08-25' }),
    capGiftwrap: capGiftwrap({ sub: 'highest mutual: 05-01', tags: [tag('picked 2026-05-01', 'green')] }),
    algo: infoPanel('Version match (Step 2)', [
      '+ exact YYYY-MM-DD equality',
      '+ giftwrap: [05-01, 03-01] vs',
      '  [05-01, 01-23] -> 2026-05-01',
      '! if checkout 04-08 != 08-25:',
      '  excluded (no date guessing)',
    ]),
  },
  {
    cToCart: link('compass', 'capCart', { label: 'version check', tone: 'blue', fromSide: 'r', toSide: 'l', toShift: -10 }),
    hToCart: link('hearth', 'capCart', { label: 'exact dates', tone: 'orange', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 10, mid: 0.55, labelAt: 0.25 }),
    cartToDisc: link('capCart', 'capDiscount', { label: '2026-08-25', tone: 'teal' }),
    hToFul: link('hearth', 'capFulfillment', { style: 'dashed', tone: 'orange', fromSide: 'r', fromShift: 10 }),
    fulToGift: link('capFulfillment', 'capGiftwrap', { label: '05-01 match', tone: 'teal' }),
  },
  [
    { path: ['cToCart', 'cartToDisc'], kind: 'profile', rate: 0.8 },
    { path: ['hToFul', 'fulToGift'], kind: 'profile', rate: 0.6 },
  ],
);

const step5Scene = scene(
  {
    compass: compass({ sub: 'omits checkout' }),
    hearth: hearth({ sub: 'checkout unshared' }),
    graph: graphZone('Step 3: Orphan pruning'),
    capCart: capCart({ sub: '2026-08-25 · active' }),
    capCheckout: capCheckout({ state: 'down', tone: 'red', sub: 'missing from Compass' }),
    capDiscount: capDiscount({ sub: 'multi-parent survives', tags: [tag('kept: cart alive', 'green')] }),
    capFulfillment: capFulfillment({ state: 'down', tone: 'red', sub: 'ORPHAN -> pruned' }),
    capGiftwrap: capGiftwrap({ sub: 'extends fulfillment' }),
    algo: infoPanel('Orphan pruning (Step 3)', [
      '! fulfillment -> checkout (gone)',
      '! fulfillment pruned (orphan 1)',
      '+ discount -> [cart, checkout]',
      '+ cart alive -> discount kept',
      '# giftwrap check runs next pass',
    ]),
  },
  {
    cToCart: link('compass', 'capCart', { label: 'active root', tone: 'blue', fromSide: 'r', toSide: 'l', toShift: -10 }),
    hToCart: link('hearth', 'capCart', { tone: 'orange', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 10 }),
    hToChk: link('hearth', 'capCheckout', { label: 'unshared', style: 'fail', fromSide: 'r', fromShift: 10, labelAt: 0.24 }),
    cartToDisc: link('capCart', 'capDiscount', { label: 'cart alive', tone: 'teal', fromSide: 'r', toSide: 'l', toShift: -10 }),
    chkToDisc: link('capCheckout', 'capDiscount', { style: 'off', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 10 }),
    chkToFul: link('capCheckout', 'capFulfillment', { label: 'orphan', style: 'fail', fromSide: 'r', fromShift: 10, labelAt: 0.24 }),
    fulToGift: link('capFulfillment', 'capGiftwrap', { label: 'extends', style: 'dashed', tone: 'amber' }),
  },
  [
    { path: ['cToCart', 'cartToDisc'], kind: 'ucp', rate: 0.8 },
    { path: ['chkToFul'], kind: 'fail', rate: 0.8 },
  ],
);

const step6Scene = scene(
  {
    compass: compass({ sub: 'Platform (4 caps)' }),
    hearth: hearth({ sub: '2 caps survive' }),
    graph: graphZone('Step 4: Transitive pruning'),
    capCart: capCart({ sub: '2026-08-25 · active' }),
    capCheckout: capCheckout({ state: 'down', tone: 'red', sub: 'missing from Compass' }),
    capDiscount: capDiscount({ sub: '2026-08-25 · active', tags: [tag('active via cart', 'green')] }),
    capFulfillment: capFulfillment({ state: 'down', tone: 'red', sub: 'pruned in pass 1' }),
    capGiftwrap: capGiftwrap({ state: 'down', tone: 'red', sub: 'ORPHAN -> pruned' }),
    algo: infoPanel('Fixed point (Step 4)', [
      '! fulfillment was already pruned',
      '! giftwrap -> fulfillment (gone)',
      '! giftwrap pruned transitively',
      '+ fixed point: 2 active remain',
      '# active = { cart, discount }',
    ]),
  },
  {
    cToCart: link('compass', 'capCart', { label: '2 active', tone: 'blue', fromSide: 'r', toSide: 'l', toShift: -10 }),
    hToCart: link('hearth', 'capCart', { tone: 'orange', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 10 }),
    hToChk: link('hearth', 'capCheckout', { label: 'missing', style: 'off', fromSide: 'r', fromShift: 10 }),
    cartToDisc: link('capCart', 'capDiscount', { label: 'active ext', tone: 'teal' }),
    chkToFul: link('capCheckout', 'capFulfillment', { style: 'off', fromSide: 'r', toSide: 'l' }),
    fulToGift: link('capFulfillment', 'capGiftwrap', { label: 'transitive', style: 'fail', labelAt: 0.22 }),
  },
  [
    { path: ['cToCart', 'cartToDisc'], kind: 'ucp', rate: 0.9 },
    { path: ['fulToGift'], kind: 'fail', rate: 0.8 },
  ],
);

const step7Scene = scene(
  {
    compass: compass({ sub: 'Platform (5 caps)' }),
    hearth: hearth({ sub: 'POST /carts handler' }),
    graph: graphZone('Response capability selection'),
    capCart: capCart({ sub: '2026-08-25 · ECHOED' }),
    capCheckout: capCheckout({ state: 'dim', sub: 'negotiated · omitted' }),
    capDiscount: capDiscount({ sub: 'extends cart · ECHOED', tags: [tag('echoed for cart', 'green')] }),
    capFulfillment: capFulfillment({ state: 'dim', sub: 'checkout-only · omitted' }),
    capGiftwrap: capGiftwrap({ state: 'dim', sub: 'checkout-only · omitted' }),
    algo: infoPanel('POST /carts -> ucp.capabilities', [
      '# 5 caps active in session',
      '+ cart      (root -> echoed)',
      '+ discount  (extends cart)',
      '! checkout  (omitted in cart)',
      '! fulf + giftwrap (omitted)',
    ]),
  },
  {
    cToCart: link('compass', 'capCart', { label: 'POST /carts', tone: 'blue', fromSide: 'r', toSide: 'l', toShift: -10 }),
    hToCart: link('hearth', 'capCart', { label: 'echo 2 of 5', tone: 'orange', fromSide: 'r', fromShift: -10, toSide: 'l', toShift: 10, mid: 0.55, labelAt: 0.25 }),
    cartToDisc: link('capCart', 'capDiscount', { label: 'cart-relevant', tone: 'teal' }),
    hToChk: link('hearth', 'capCheckout', { label: 'omitted', style: 'off', fromSide: 'r', fromShift: 10 }),
    chkToFul: link('capCheckout', 'capFulfillment', { style: 'off' }),
    fulToGift: link('capFulfillment', 'capGiftwrap', { style: 'off' }),
  },
  [
    { path: ['cToCart', 'cartToDisc'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 },
  ],
);

const step8Scene = scene(
  {
    compass: compass({ sub: 'Platform (5 caps)' }),
    hearth: hearth({ sub: 'POST /checkout' }),
    graph: graphZone('Checkout response + map_order'),
    capCart: capCart({ state: 'dim', sub: 'cart-only · omitted' }),
    capCheckout: capCheckout({ sub: '2026-08-25 · ECHOED' }),
    capDiscount: capDiscount({ sub: 'extends checkout · ECHOED' }),
    capFulfillment: capFulfillment({ sub: 'extends checkout · ECHOED' }),
    capGiftwrap: capGiftwrap({ sub: 'extends fulf · ECHOED', tags: [tag('4 echoed', 'green')] }),
    algo: infoPanel('ucp.map_order (response)', [
      '> payment_handlers order:',
      '  ["dev.shopify.shop_pay",',
      '   "com.google.pay"]',
      '+ unlisted keys stay valid',
      '# array survives RFC 8785 sign',
    ]),
  },
  {
    cToChk: link('compass', 'capCheckout', { label: 'checkout', tone: 'blue', fromSide: 'r', fromShift: 6, toSide: 'l', toShift: -10, mid: 0.6, labelAt: 0.24 }),
    hToChk: link('hearth', 'capCheckout', { label: 'echo 4 + map', tone: 'orange', fromSide: 'r', toSide: 'l', toShift: 10, labelAt: 0.54 }),
    chkToDisc: link('capCheckout', 'capDiscount', { label: 'echoed', tone: 'teal', fromSide: 'r', fromShift: -10 }),
    chkToFul: link('capCheckout', 'capFulfillment', { label: 'echoed', tone: 'teal', fromSide: 'r', fromShift: 10 }),
    fulToGift: link('capFulfillment', 'capGiftwrap', { label: 'echoed', tone: 'orange' }),
  },
  [
    { path: ['cToChk', 'chkToDisc'], pattern: ['ucp', 'sig'], rate: 0.7 },
    { path: ['hToChk', 'chkToFul', 'fulToGift'], pattern: ['ucp', 'sig'], rate: 0.8 },
  ],
);

const step9Scene = scene(
  {
    compass: compass({ sub: 'Legacy Platform (3)', tags: [tag('checkout 2026-04-08', 'red')] }),
    hearth: hearth({ sub: 'returns HTTP 200', tags: [tag('capabilities_incompatible', 'red')] }),
    graph: graphZone('Empty intersection -> HTTP 200', { tone: 'red' }),
    webFallback: box(680, 88, 'Web checkout', { icon: 'globe', tone: 'slate', sub: 'continue_url fallback' }),
    capCheckout: capCheckout({ state: 'down', tone: 'red', sub: '04-08 != 08-25 · dropped' }),
    capFulfillment: capFulfillment({ state: 'down', tone: 'red', sub: 'orphan · pruned' }),
    capGiftwrap: capGiftwrap({ state: 'down', tone: 'red', sub: 'orphan · pruned' }),
    algo: infoPanel('capabilities_incompatible', [
      '+ HTTP 200 OK (JSON-RPC result)',
      '! ucp.status: "error"  caps: {}',
      '! severity:   unrecoverable',
      '> continue_url web fallback',
      '# valid profile, 0 mutual caps',
    ]),
  },
  {
    fallback: link('compass', 'webFallback', { label: 'continue_url', style: 'dashed', tone: 'slate', fromSide: 'r', fromShift: -12, toSide: 'l', labelAt: 0.72 }),
    cToChk: link('compass', 'capCheckout', { label: '04-08 vs 08-25', style: 'fail', fromSide: 'r', fromShift: 14, toSide: 't', labelAt: 0.25 }),
    hToChk: link('hearth', 'capCheckout', { label: '0 active', style: 'off', fromSide: 'r', toSide: 'l', labelAt: 0.5 }),
    chkToFul: link('capCheckout', 'capFulfillment', { label: 'pruned', style: 'fail', labelAt: 0.24 }),
    fulToGift: link('capFulfillment', 'capGiftwrap', { label: 'pruned', style: 'fail', labelAt: 0.22 }),
  },
  [
    { path: ['cToChk'], kind: 'fail', rate: 0.8 },
    { path: ['chkToFul', 'fulToGift'], kind: 'fail', rate: 0.7 },
    { path: ['fallback'], kind: 'ucp', rate: 0.6 },
  ],
);

const recapScene = scene(
  {
    compass: compass({ sub: 'Platform (5 caps)' }),
    hearth: hearth({ sub: 'Business (7 caps)' }),
    graph: graphZone('Deterministic UCP negotiation'),
    capCart: capCart({ state: 'dim', sub: 'omitted on checkout' }),
    capCheckout: capCheckout({ sub: '2026-08-25 · active' }),
    capDiscount: capDiscount({ sub: '2026-08-25 · active' }),
    capFulfillment: capFulfillment({ sub: '2026-08-25 · active' }),
    capGiftwrap: capGiftwrap({ sub: '2026-05-01 · active', tags: [tag('0 drift · 0 orphans', 'green')] }),
    algo: infoPanel('Negotiation summary', [
      '1. Match name + exact version',
      '2. Prune orphans to fixed point',
      '3. Echo op-relevant ucp caps',
      '4. Order maps via map_order',
      '5. Empty -> 200 + continue_url',
    ]),
  },
  {
    cToChk: link('compass', 'capCheckout', { label: 'UCP-Agent', tone: 'blue', fromSide: 'r', fromShift: 6, toSide: 'l', toShift: -10, mid: 0.6, labelAt: 0.24 }),
    hToChk: link('hearth', 'capCheckout', { label: '4 active caps', tone: 'orange', fromSide: 'r', toSide: 'l', toShift: 10, labelAt: 0.54 }),
    chkToDisc: link('capCheckout', 'capDiscount', { tone: 'teal', fromSide: 'r', fromShift: -10 }),
    chkToFul: link('capCheckout', 'capFulfillment', { tone: 'teal', fromSide: 'r', fromShift: 10 }),
    fulToGift: link('capFulfillment', 'capGiftwrap', { tone: 'orange' }),
  },
  [
    { path: ['cToChk', 'chkToDisc'], kind: 'profile', rate: 0.7 },
    { path: ['hToChk', 'chkToFul', 'fulToGift'], pattern: ['ucp', 'sig'], rate: 0.9 },
  ],
);

export default {
  id: 'capability-negotiation',
  title: 'Capability Intersection & Orphan Pruning',
  summary: 'How UCP intersects capabilities, enforces exact versions, prunes orphan extensions, and orders maps.',
  minutes: 10,
  level: 'beginner',
  metrics: [
    { key: 'adv', label: 'Advertised caps' },
    { key: 'active', label: 'Active caps' },
    { key: 'pruned', label: 'Orphaned caps', better: 'lower' },
    { key: 'drift', label: 'Payload bloat', better: 'lower' },
  ],
  legend: ['profile', 'ucp', 'fail', 'sig'],
  goals: [
    { text: 'Why un-negotiated capabilities create validation drift', step: 2 },
    { text: 'How name intersection and exact version selection pick dates', step: 4 },
    { text: 'How orphan pruning handles single-parent and multi-parent extensions', step: 5 },
    { text: 'Why responses filter ucp.capabilities and use map_order', step: 8 },
    { text: 'Why empty intersection returns HTTP 200 capabilities_incompatible', step: 9 },
  ],
  quiz: [
    {
      q: 'Hearth &amp; Roam advertises <code>checkout</code>, <code>cart</code>, <code>fulfillment</code> (extends <code>checkout</code>), <code>discount</code> (extends <code>[cart, checkout]</code>), and <code>com.hearthandroam.giftwrap</code> (extends <code>fulfillment</code>). Compass advertises <code>cart</code>, <code>fulfillment</code>, <code>discount</code>, and <code>giftwrap</code>. Which capabilities survive negotiation?',
      options: [
        'Only dev.ucp.shopping.cart, because both extensions list checkout as a parent',
        'dev.ucp.shopping.cart and dev.ucp.shopping.discount, while fulfillment and giftwrap are pruned',
        'cart, fulfillment, and discount stay active, while only giftwrap is pruned',
        'None remain active, and Hearth & Roam must return capabilities_incompatible',
      ],
      answer: 1,
      why: 'Name intersection keeps cart, fulfillment, discount, and giftwrap. Orphan pruning drops fulfillment because its sole parent (checkout) is absent, keeps discount because its second parent (cart) survived, and then transitively prunes giftwrap.',
    },
    {
      q: 'Hearth &amp; Roam advertises <code>dev.ucp.shopping.checkout</code> at <code>["2026-08-25"]</code> and <code>com.hearthandroam.giftwrap</code> at <code>["2026-05-01", "2026-03-01"]</code>. Compass advertises <code>checkout</code> at <code>["2026-04-08"]</code> and <code>giftwrap</code> at <code>["2026-05-01", "2026-01-23"]</code>. What does version selection do?',
      options: [
        'It treats 2026-08-25 as compatible with 2026-04-08 and runs checkout at 2026-04-08',
        'It drops both capabilities because neither profile shares every date in the other',
        'It excludes checkout for zero exact overlap and selects 2026-05-01 for giftwrap',
        'It returns HTTP 422 version_unsupported immediately because checkout dates differ',
      ],
      answer: 2,
      why: 'Capability version compatibility requires exact YYYY-MM-DD equality, never date-order inference. When profiles share dates, Step 2 picks the highest mutual date (2026-05-01); with zero shared dates, checkout is excluded (HTTP 422 version_unsupported is only for top-level ucp.version).',
    },
    {
      q: 'Hearth &amp; Roam and Compass negotiate 5 active capabilities (<code>checkout</code>, <code>cart</code>, <code>fulfillment</code>, <code>discount</code>, <code>giftwrap</code>) and 3 payment handlers. Compass calls <code>POST /carts</code>, and a later checkout response sets <code>map_order.payment_handlers: ["dev.shopify.shop_pay"]</code>. Which behavior is correct?',
      options: [
        'The cart response echoes only cart and discount; on checkout, unlisted handlers remain valid after shop_pay',
        'The cart response echoes all five negotiated capabilities, and map_order drops unlisted payment handlers',
        'The cart response echoes checkout and fulfillment too, while map_order hides shop_pay from Compass',
        'The cart response omits discount because discount extends checkout, and map_order sorts requests',
      ],
      answer: 0,
      why: 'Response Capability Selection echoes only negotiated capabilities relevant to the operation (cart and discount for carts, since discount lists cart in extends). Meanwhile, map_order is a traversal hint for responses and profiles, never an allowlist.',
    },
    {
      q: 'A platform sends a valid <code>UCP-Agent</code> profile URL that Hearth &amp; Roam fetches cleanly, yet every capability fails name matching or version selection, leaving zero active capabilities. What does Hearth &amp; Roam return over REST?',
      options: [
        'HTTP 424 profile_unreachable with an empty JSON body and no continue_url',
        'HTTP 422 profile_malformed because no checkout extensions could be composed',
        'HTTP 400 invalid_profile_url so the platform caches a corrected agent profile',
        'HTTP 200 with <code>ucp.status</code> error, <code>capabilities_incompatible</code>, and optional <code>continue_url</code>',
      ],
      answer: 3,
      why: 'Because the platform profile was reachable and valid, an empty intersection is a business negotiation outcome rather than a discovery failure. REST returns HTTP 200 with <code>ucp.status: "error"</code>, code <code>capabilities_incompatible</code>, severity <code>unrecoverable</code>, and optional <code>continue_url</code>.',
    },
  ],
  steps: [
    {
      short: 'Two profiles',
      chapter: 'setup',
      title: 'Business and Platform advertise differing capabilities',
      body: [
        'Hearth &amp; Roam publishes seven capabilities in <code>/.well-known/ucp</code> under UCP <code>v2026-08-25</code>: root capabilities <code>dev.ucp.shopping.checkout</code> and <code>dev.ucp.shopping.cart</code>, plus five modular features.',
        'An <span class="term">extension</span> is an optional capability that augments one or more parent capabilities via its <code>extends</code> field. Here, Hearth &amp; Roam advertises <code>dev.ucp.shopping.fulfillment</code>, <code>dev.ucp.shopping.discount</code>, <code>dev.ucp.common.loyalty</code>, <code>dev.ucp.common.payment.ap2_mandate</code>, and <code>com.hearthandroam.giftwrap</code> (which extends <code>fulfillment</code>).',
        'Compass brings a smaller Platform Profile with just four: <code>cart</code>, <code>fulfillment</code>, <code>discount</code>, and <code>giftwrap</code>.',
      ],
      metrics: { adv: '7 / 4', active: 0, pruned: 0, drift: 0 },
      scene: step1Scene,
    },
    {
      short: 'Drift',
      chapter: 'problem',
      title: 'Sending un-negotiated extensions causes validation drift',
      body: [
        'Before matching both profiles, suppose Hearth &amp; Roam blindly enables all seven of its advertised capabilities and returns checkout, loyalty, and mandate fields.',
        'Compass only understands the four capabilities in its own Platform Profile. Three un-negotiated blocks arrive that Compass’s client schema cannot validate.',
        'Both parties must agree on one deterministic active set before sending domain payloads.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never assume a Platform supports every capability in <code>/.well-known/ucp</code>. Un-negotiated extension fields break strict schema validation.',
      },
      changes: [
        '+ Un-negotiated payload drift panel',
        '− Compass Platform Profile (4) and Hearth & Roam Profile (7)',
        '~ Active caps 0 → 7',
        '~ Payload bloat 0 → 3',
      ],
      metrics: { adv: '7 / 4', active: { v: 7, tone: 'warn' }, pruned: 0, drift: { v: 3, tone: 'bad' } },
      scene: step2Scene,
    },
    {
      short: 'Name match',
      chapter: 'solution',
      title: 'Algorithm Step 1: Compute capability name intersection',
      body: [
        'Hearth &amp; Roam stops guessing and runs UCP’s deterministic <span class="term">capability intersection</span>, the negotiation algorithm that keeps only mutually supported features from both profiles.',
        'Step 1 matches strictly by reverse-domain <code>name</code>. Keep each Business capability only if the Platform also advertises that exact name.',
        'From seven Business capabilities, four match (<code>cart</code>, <code>fulfillment</code>, <code>discount</code>, <code>com.hearthandroam.giftwrap</code>), while <code>checkout</code>, <code>loyalty</code>, and <code>ap2_mandate</code> drop out immediately.',
      ],
      changes: [
        '+ Step 1: Name intersection graph and 4 capability nodes',
        '+ Name intersection (Step 1) panel',
        '− Un-negotiated payload drift panel',
        '~ Active caps 7 → 4',
        '~ Payload bloat 3 → 0',
      ],
      metrics: { adv: '7 / 4', active: 4, pruned: 0, drift: 0 },
      scene: step3Scene,
    },
    {
      short: 'Version check',
      chapter: 'technique',
      title: 'Algorithm Step 2: Match exact dates and pick the highest',
      body: [
        'Step 2 compares the <code>version</code> arrays of each matched capability. Compatibility requires exact <code>YYYY-MM-DD</code> string equality, never date-order guessing.',
        'If both arrays share dates, pick the highest mutual date. Here <code>cart</code>, <code>fulfillment</code>, and <code>discount</code> match at <code>2026-08-25</code>, while <code>giftwrap</code> selects <code>2026-05-01</code> from overlapping arrays.',
        'If there is zero exact overlap (for instance, if <code>checkout</code> had <code>2026-04-08</code> vs <code>2026-08-25</code>), exclude that capability.',
      ],
      callout: {
        kind: 'insight',
        text: 'UCP <code>dev.ucp.*</code> entries declare one date per profile; multi-version arrays mainly appear on third-party extensions like <code>com.hearthandroam.giftwrap</code>.',
      },
      changes: [
        '+ Version match (Step 2) panel',
        '~ Graph updates to show exact version selection',
        '− Name intersection (Step 1) panel',
      ],
      metrics: { adv: '7 / 4', active: 4, pruned: 0, drift: 0 },
      scene: step4Scene,
    },
    {
      short: 'Orphan prune',
      chapter: 'technique',
      title: 'Algorithm Step 3: Prune orphans while keeping multi-parent caps',
      body: [
        'Next, check every extension’s <code>extends</code> field. When an extension loses every parent listed in <code>extends</code>, <span class="term">orphan pruning</span> drops it because it has no surviving root schema to augment.',
        'Here, <code>dev.ucp.shopping.fulfillment</code> specifies single-parent <code>extends: "dev.ucp.shopping.checkout"</code>, which is missing. So Step 3 prunes <code>fulfillment</code>.',
        'Multi-parent <code>dev.ucp.shopping.discount</code> specifies <code>extends: ["dev.ucp.shopping.cart", "dev.ucp.shopping.checkout"]</code>. It stays active because at least one parent (<code>cart</code>) survived.',
      ],
      changes: [
        '+ shopping.checkout (absent parent) and Orphan pruning (Step 3) panel',
        '~ shopping.fulfillment pruned as orphan; shopping.discount kept',
        '− Version match (Step 2) panel',
        '~ Active caps 4 → 3',
        '~ Orphaned caps 0 → 1',
      ],
      metrics: { adv: '7 / 4', active: 3, pruned: { v: 1, tone: 'warn' }, drift: 0 },
      scene: step5Scene,
    },
    {
      short: 'Fixed point',
      chapter: 'technique',
      title: 'Algorithm Step 4: Repeat pruning across transitive chains',
      body: [
        'A single pass misses chained extensions. Look at <code>com.hearthandroam.giftwrap</code>, which declares <code>extends: "dev.ucp.shopping.fulfillment"</code>.',
        'At the start of Step 3, <code>fulfillment</code> was still in the candidate list. Only after <code>fulfillment</code> was pruned did <code>giftwrap</code> lose its parent.',
        'Step 4 repeats Step 3 until a fixed point with zero further removals. Now <code>giftwrap</code> is pruned transitively, leaving <code>cart</code> and <code>discount</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Always loop orphan pruning until a full pass removes nothing. Extension trees can be multiple hops deep.',
      },
      changes: [
        '+ Fixed point (Step 4) panel',
        '~ giftwrap pruned transitively via removed fulfillment',
        '− Orphan pruning (Step 3) panel',
        '~ Active caps 3 → 2',
        '~ Orphaned caps 1 → 2',
      ],
      metrics: { adv: '7 / 4', active: 2, pruned: { v: 2, tone: 'warn' }, drift: 0 },
      scene: step6Scene,
    },
    {
      short: 'Response set',
      chapter: 'technique',
      title: 'Responses echo only active, operation-relevant capabilities',
      body: [
        'Suppose Compass upgrades its profile to include <code>checkout</code> too (5 advertised caps), so all 5 intersect cleanly with zero orphans.',
        'Even then, Hearth &amp; Roam must not echo all five in every payload. Under Response Capability Selection, <code>ucp.capabilities</code> includes only active capabilities relevant to that operation.',
        'On a <code>POST /carts</code> (<code>create_cart</code>) response, Hearth &amp; Roam echoes only <code>cart</code> and <code>discount</code> (2 active in response), omitting <code>checkout</code>, <code>fulfillment</code>, and <code>giftwrap</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'An extension is relevant if any entry in its <code>extends</code> matches the operation’s root capability (<code>checkout</code>, <code>cart</code>, or <code>order</code>).',
      },
      changes: [
        '+ POST /carts -> ucp.capabilities panel',
        '~ Compass adds checkout; cart response filters 5 session caps to 2',
        '− Fixed point (Step 4) panel',
        '~ Advertised caps 7 / 4 → 7 / 5',
        '~ Orphaned caps 2 → 0',
      ],
      metrics: { adv: '7 / 5', active: 2, pruned: 0, drift: 0 },
      scene: step7Scene,
    },
    {
      short: 'map_order',
      chapter: 'technique',
      title: 'map_order declares key order without acting as an allowlist',
      body: [
        'On <code>POST /checkout-sessions</code>, the response echoes the four checkout-relevant capabilities (<code>checkout</code>, <code>fulfillment</code>, <code>discount</code>, <code>giftwrap</code>) and <code>payment_handlers</code>.',
        'JSON object keys are unordered, and RFC 8785 canonicalization sorts map keys alphabetically before signing. To declare key order, Hearth &amp; Roam adds <span class="term">map_order</span> inside <code>ucp</code>. Each entry maps a target field name to an array of keys that survives RFC 8785 signing.',
        'Crucially, <code>map_order</code> is never an allowlist and never appears on requests. Unlisted keys stay active after listed ones.',
      ],
      callout: {
        kind: 'tip',
        text: 'Partial arrays in <code>map_order</code> are valid, and consumers must ignore unknown entries or repeated keys rather than rejecting the response.',
      },
      changes: [
        '+ ucp.map_order (response) panel',
        '~ Checkout response echoes 4 caps and orders payment_handlers',
        '− POST /carts -> ucp.capabilities panel',
        '~ Active caps 2 → 4',
      ],
      metrics: { adv: '7 / 5', active: 4, pruned: 0, drift: 0 },
      scene: step8Scene,
    },
    {
      short: 'Empty set',
      chapter: 'problem',
      title: 'Empty intersection returns HTTP 200 capabilities_incompatible',
      body: [
        'What if a legacy platform advertises <code>checkout</code> at <code>2026-04-08</code> plus <code>fulfillment</code> and <code>giftwrap</code>? Version selection drops <code>checkout</code>, and orphan pruning drops both extensions, leaving zero active capabilities.',
        'Because the Platform Profile was fetched and valid JSON, this is a business negotiation outcome, not a discovery error. REST returns HTTP 200 (MCP returns a normal <code>result</code>) with <code>ucp.status: "error"</code> and empty <code>capabilities: {}</code>.',
        'The message reports <code>capabilities_incompatible</code> with severity <code>unrecoverable</code> and an optional <code>continue_url</code> web handoff.',
      ],
      callout: {
        kind: 'warn',
        text: 'Compare transport codes: bad profile URLs return 400, 422, or 424, whereas empty intersection returns HTTP 200 with <code>capabilities_incompatible</code>.',
      },
      changes: [
        '+ Web checkout (continue_url fallback)',
        '+ capabilities_incompatible panel',
        '− shopping.cart, shopping.discount, and ucp.map_order (response)',
        '~ Advertised caps 7 / 5 → 7 / 3',
        '~ Active caps 4 → 0',
        '~ Orphaned caps 0 → 2',
      ],
      metrics: { adv: '7 / 3', active: { v: 0, tone: 'bad' }, pruned: { v: 2, tone: 'bad' }, drift: 0 },
      scene: step9Scene,
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: deterministic negotiation without payload bloat',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Capability intersection</b> runs in four steps: match reverse-domain <code>name</code>, pick the highest exact mutual <code>version</code>, prune orphaned <b>extensions</b>, and repeat to a fixed point.</li>'
          + '<li>Single-parent extensions drop when their parent disappears, whereas multi-parent extensions survive as long as at least one parent remains active.</li>'
          + '<li>Responses must echo in <code>ucp.capabilities</code> only negotiated capabilities relevant to that operation (a cart response omits <code>checkout</code> and <code>fulfillment</code>).</li>'
          + '<li><code>map_order</code> inside <code>ucp</code> maps each target field to an ordered key array that survives RFC 8785 signing, never acting as an allowlist.</li>'
          + '<li>An empty intersection returns HTTP 200 with <code>ucp.status: "error"</code>, <code>capabilities_incompatible</code>, severity <code>unrecoverable</code>, and optional <code>continue_url</code>.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Dynamic Schema Composition &amp; Extensions</b>. How negotiated capabilities compose JSON Schemas dynamically via allOf without a 2^N explosion.',
      },
      changes: [
        '+ shopping.cart, shopping.discount, and Negotiation summary panel',
        '− Web checkout and capabilities_incompatible panel',
        '~ Advertised caps 7 / 3 → 7 / 5',
        '~ Active caps 0 → 4',
        '~ Orphaned caps 2 → 0',
      ],
      metrics: { adv: '7 / 5', active: { v: 4, tone: 'good' }, pruned: 0, drift: 0 },
      scene: recapScene,
    },
  ],
};
