import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Buyer), Compass (Platform), Mission Roastery (Hearth & Roam café / MoR),
// plus VaultPay (CP) and ClearSettle (PSP) for Draft (main@6ebfda2) food checkout.
const maya = (o = {}) =>
  box(86, 86, 'Maya', { icon: 'user', tone: 'slate', ...o });

const compass = (o = {}) =>
  box(86, 218, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const roastery = (o = {}) =>
  box(704, 180, 'Mission Roastery', { icon: 'cart', tone: 'orange', sub: 'MoR · est_mission_01', ...o });

export default {
  id: 'food-checkout',
  title: 'Food Checkout: Dish Modifications, Fulfillment & Tips (Draft)',
  summary: 'Draft food ordering: single-venue checkout, dish modifications, pickup windows, and tips (main@6ebfda2).',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'mods', label: 'Dish modifiers' },
    { key: 'tipCents', label: 'Tip cents', unit: '¢' },
    { key: 'prepMin', label: 'Prep window', unit: 'min' },
    { key: 'state', label: 'Kitchen sync' },
  ],
  legend: ['ucp', 'profile', 'token', 'fail'],
  goals: [
    { text: 'Why food checkout uses single-establishment scoping and Draft status', step: 1 },
    { text: 'Why free-text notes fail modifier pricing and kitchen printer rules', step: 2 },
    { text: 'How structured dish modifications price add-ons and reuse core lifecycle', step: 3 },
    { text: 'How order-wide food fulfillment handles delivery vs pickup destinations', step: 4 },
    { text: 'How tip options and custom amounts settle gratuity under MoR control', step: 6 },
    { text: 'How REST and MCP share payment handlers, headers, and Draft trade-offs', step: 8 },
  ],
  quiz: [
    {
      q: 'Maya orders two identical Pour-Over Coffees with double Oat Milk (<code>+100</code> cents per unit) and puts <code>"extra oat milk, warm croissant"</code> in <code>line_items[0].note</code> while omitting <code>modifications[]</code>. Under <code>dev.ucp.food.checkout</code> (<b>Draft main@6ebfda2</b>), what must happen?',
      options: [
        'Mission Roastery adds 200 cents per coffee from the note text and sends one merged kitchen ticket',
        'Compass repeats mod_oat_milk twice inside modifications[] to express double oat milk cleanly',
        'Mission Roastery keeps the base price unchanged, warns note_contains_modification, and expects one mod_oat_milk with quantity: 2',
        'Compass merges the coffee and croissant into one line_item because both belong to Mission Roastery',
      ],
      answer: 2,
      why: 'Under <code>dev.ucp.food.checkout</code>, <code>line_items[].note</code> passes verbatim to the kitchen and <b>MUST NOT</b> alter price; the Business warns with <code>note_contains_modification</code>. Repeated modifiers must use <code>quantity: 2</code> on one entry rather than duplicating IDs, and distinct configured dishes stay separate line items.',
    },
    {
      q: 'Compass switches Maya’s Mission Roastery order to pickup and sends <code>fulfillment.methods[0]</code> with <code>type: "pickup"</code>, a full <code>destination: { type: "business_location" }</code> object, and both Counter Pickup and paused Curbside Pickup in <code>selected_preference_option_ids[]</code>. What is conformant?',
      options: [
        'Mission Roastery validates the Platform-written destination object and blocks ready_for_complete until Curbside is removed',
        'Pickup destination is ucp_request: "omit"; Compass sends type: "pickup" only, and Mission Roastery fills location_destination and drops paused preferences with a warning',
        'Compass partitions coffee and croissant into separate fulfillment groups[] so each dish carries its own pickup slot',
        'Mission Roastery ignores requested_fulfillment_time when present and locks the café to ASAP pickup windows only',
      ],
      answer: 1,
      why: 'In <code>dev.ucp.food.fulfillment</code>, pickup <code>destination</code> is response-only (<code>ucp_request: "omit"</code>): Platforms omit it and send <code>type: "pickup"</code> so the Business populates <code>location_destination</code>. Food fulfillment is order-wide (no <code>groups[]</code>), and unavailable handoff preferences drop with a warning without blocking checkout.',
    },
    {
      q: 'Mission Roastery returns <code>tip.options[]</code> with <code>tip_15</code> (<code>percentage: 15</code>) and <code>tip_200</code> (<code>absolute: 200</code>) on a <code>1050</code>-cent pre-discount subtotal (<code>200</code> cents off promo active). Maya wants a <code>200</code>-cent tip. Which request satisfies <code>tip.json</code>, and how do percentage tips resolve?',
      options: [
        'Send both selected_option_id: "tip_200" and custom_amount: 200 together; percentage options calculate against the post-tax grand total',
        'Send selected_option_id: "tip_200" on POST create_checkout; percentage options compute against the 850-cent discounted subtotal',
        'Omit display_text on the totals[] tip entry because tip is a built-in common total type across all UCP verticals',
        'Send either selected_option_id: "tip_200" (on update) or custom_amount: 200, never both; percentage options compute against the 1050-cent pre-discount subtotal',
      ],
      answer: 3,
      why: '<code>tip.json</code> enforces <code>oneOf</code> between <code>selected_option_id</code> (update-only), <code>custom_amount</code>, and unset, so sending both fails validation. Businesses compute percentage options against the pre-discount <code>subtotal</code> (<code>1050</code> cents) and must include <code>display_text</code> on <code>type: "tip"</code> in <code>totals[]</code>.',
    },
    {
      q: 'Maya asks Compass over MCP to order a croissant from Mission Roastery and an espresso from Hearth &amp; Roam’s Embarcadero café in one checkout, then retry <code>complete_checkout</code> after a timeout. What does <b>Draft (main@6ebfda2)</b> specify?',
      options: [
        'Single-establishment scoping requires one food_establishment per session (two checkouts needed), while complete_checkout uses meta["idempotency-key"] and returns order.label plus tracking_url',
        'Food checkout automatically creates two fulfillment groups[] inside one session and skips meta["idempotency-key"] on MCP',
        'Both locations combine under dev.ucp.food.checkout because dev.ucp.food shipped frozen inside v2026-08-25',
        'The Platform places checkout.id inside params.arguments.checkout and writes order.label before kitchen acceptance',
      ],
      answer: 0,
      why: '<code>dev.ucp.food.checkout</code> is a <b>Draft (main@6ebfda2)</b> capability with single-establishment scoping, so dishes from two cafés require two separate checkout sessions. On MCP, <code>complete_checkout</code> takes top-level <code>id</code> (outside <code>checkout</code>) plus <code>meta["idempotency-key"]</code> for safe retries and returns Business-authored <code>order.label</code> and <code>order.tracking_url</code>.',
    },
  ],
  steps: [
    {
      short: 'Draft setup',
      chapter: 'setup',
      title: 'Mission Roastery enables Draft food checkout under dev.ucp.food',
      body: [
        'Maya orders an illustrative Pour-Over Coffee (<code>500</code> cents) and Cardamom Croissant (<code>450</code> cents) from Hearth &amp; Roam’s <b>Mission Roastery</b> café via Compass.',
        'Compass fetches <code>/.well-known/ucp</code> and discovers <b>Draft (main@6ebfda2)</b> capabilities: service <code>dev.ucp.food</code>, <code>dev.ucp.food.checkout</code>, <code>dev.ucp.food.fulfillment</code>, and <code>dev.ucp.food.tip</code>.',
        'Unlike multi-warehouse shopping, food checkout enforces <span class="term">single-establishment scoping</span>: binding every dish in one session to a single <code>food_establishment</code> kitchen. Cooked-to-order items travel together within one freshness window.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>Draft (main@6ebfda2)</code> capabilities are post-<code>v2026-08-25</code> working drafts, not part of the frozen normative release.',
      },
      metrics: { mods: 0, tipCents: 0, prepMin: null, state: 'draft_scope' },
      scene: scene(
        {
          maya: maya({ sub: 'coffee + croissant' }),
          compass: compass({ sub: 'fetches profile' }),
          draftProf: box(388, 178, 'Draft Food Profile', {
            icon: 'file',
            tone: 'teal',
            sub: '/.well-known/ucp',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          roastery: roastery({ sub: 'MoR · 1 kitchen' }),
          scopePanel: panel(394, 386, 'Draft scope (main@6ebfda2)', [
            '> svc: dev.ucp.food (rest, mcp)',
            '+ cap: dev.ucp.food.checkout',
            '+ ext: fulfillment + tip (Draft)',
            '+ scope: 1 food_establishment',
            '# Pre-release; not in v2026-08-25',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'café order', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToProf: link('compass', 'draftProf', { label: 'GET profile', tone: 'teal' }),
          profToR: link('draftProf', 'roastery', { label: '1 kitchen', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToProf', 'profToR'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.75 }],
      ),
    },
    {
      short: 'Notes trap',
      chapter: 'problem',
      title: 'Free-text kitchen notes fail modifier pricing and kitchen printer rules',
      body: [
        'Maya asks for “oat milk, extra hot, no foam, sliced” on her order. Without structured menu IDs, Compass stuffs all instructions into one free-text <code>note</code> string, leaving <code>mods</code> at <code>0</code>.',
        'Under <code>dev.ucp.food.checkout</code>, <code>line_items[].note</code> is passed verbatim to the kitchen and <b>MUST NOT</b> change prices or inject structured modifiers.',
        'Mission Roastery misses the <code>+100</code>-cent Oat Milk charge, lacks structured codes for its POS printer, and emits a <code>note_contains_modification</code> warning.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never put priced add-ons or menu-modeled allergies in free-text <code>note</code> fields: Platforms cannot present notes as verified modifications.',
      },
      changes: [
        '+ Free-Text Note Trap & Why free-text notes fail panel',
        '− Draft Food Profile & Draft scope (main@6ebfda2) panel',
        '~ Kitchen sync draft_scope → note_ignored',
      ],
      metrics: { mods: { v: 0, tone: 'bad' }, tipCents: 0, prepMin: null, state: { v: 'note_ignored', tone: 'bad' } },
      scene: scene(
        {
          maya: maya({ state: 'dim', sub: 'wants oat + hot' }),
          compass: compass({ sub: 'stuffs note text' }),
          noteTrap: box(394, 178, 'Free-Text Note Trap', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'note: "oat milk, extra hot..."',
            tags: [tag('0 mods · unpriced', 'red')],
          }),
          roastery: roastery({ state: 'down', tone: 'red', sub: 'missed +100¢ add-on' }),
          trapPanel: panel(394, 386, 'Why free-text notes fail', [
            '! note: "oat milk, extra hot..."',
            '! note cannot add +100c price',
            '! POS printer lacks menu IDs',
            '! -> note_contains_modification',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'custom drink', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToTrap: link('compass', 'noteTrap', { label: 'POST note', tone: 'blue' }),
          trapFail: link('noteTrap', 'roastery', { label: '+100¢ lost', style: 'fail' }),
        },
        [
          { path: ['mToC', 'cToTrap'], kind: 'ucp', rate: 0.9 },
          { path: ['trapFail'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Dish mods',
      chapter: 'solution',
      title: 'Structured dish modifications price add-ons and reuse core lifecycle',
      body: [
        'Compass sends menu-backed IDs to <code>POST /checkout-sessions</code>. Each <span class="term">dish modification</span> is a structured menu customization in <code>modifications[]</code> (priced at <code>0</code> cents or more). Compass sends <code>id</code> and optional <code>quantity</code>, and Mission Roastery echoes title and price.',
        'Line 1 pairs <code>dish_pourover</code> (<code>500</code> cents) with <code>mod_oat_milk</code> (<code>+100</code> cents) and <code>mod_extra_hot</code> (<code>0</code> cents), totaling <code>600</code> cents and <code>2</code> modifiers.',
        'Line 2 holds <code>dish_croissant</code> (<code>450</code> cents) with verbatim <code>note: "Warm please"</code> (<code>1050</code> cents subtotal). Food checkout reuses UCP’s <code>totals[]</code>, <code>actions{}</code>, <code>payment</code>, and 6-status lifecycle (starting <code>incomplete</code>).',
      ],
      callout: {
        kind: 'tip',
        text: 'Express repeated modifiers with <code>quantity</code> on one object rather than duplicate IDs, and keep distinct dish configs as separate <code>line_items[]</code>.',
      },
      changes: [
        '+ dev.ucp.food.checkout zone, Line 1: Coffee + 2 Mods, Line 2: Croissant & Line item & modifier rules panel',
        '− Free-Text Note Trap & Why free-text notes fail panel',
        '~ Dish modifiers 0 → 2',
        '~ Kitchen sync note_ignored → incomplete',
      ],
      metrics: { mods: { v: 2, tone: 'good' }, tipCents: 0, prepMin: null, state: 'incomplete' },
      scene: scene(
        {
          maya: maya({ sub: '2 distinct items' }),
          compass: compass({ sub: 'dish + mod IDs' }),
          chkZone: zone(394, 174, 344, 248, 'dev.ucp.food.checkout', {
            tone: 'orange',
            sub: 'Draft main@6ebfda2',
          }),
          lineCoffee: box(394, 122, 'Line 1: Coffee + 2 Mods', {
            icon: 'cart',
            tone: 'orange',
            sub: '500¢ + oat 100¢ + hot 0¢',
            tags: [tag('600¢ · 2 mods', 'green')],
          }),
          lineCroissant: box(394, 236, 'Line 2: Croissant', {
            icon: 'file',
            tone: 'teal',
            sub: '450¢ · note: "Warm please"',
          }),
          roastery: roastery({ sub: 'MoR · subtotal 1050¢' }),
          modPanel: panel(394, 408, 'Line item & modifier rules', [
            '+ req sends dish.id + mod.id only',
            '+ 500c + 100c + 0c = 600c (li_1)',
            '+ Croissant 450c + note = 1050c',
            '+ Reuses 6 statuses & actions{}',
            '# Business echoes title & price',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'picks mods', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToL1: link('compass', 'lineCoffee', { label: 'mod IDs', fromSide: 'r', fromShift: -8, toSide: 'l', tone: 'blue' }),
          cToL2: link('compass', 'lineCroissant', { label: 'note only', fromSide: 'r', fromShift: 8, toSide: 'l', tone: 'teal' }),
          l1ToR: link('lineCoffee', 'roastery', { label: '600¢', fromSide: 'r', toSide: 'l', toShift: -10, tone: 'orange', heads: 'both' }),
          l2ToR: link('lineCroissant', 'roastery', { label: '450¢', fromSide: 'r', toSide: 'l', toShift: 10, tone: 'teal', heads: 'both' }),
        },
        [
          { path: ['mToC', 'cToL1', 'l1ToR'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['cToL2', 'l2ToR'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Fulfillment',
      chapter: 'technique',
      title: 'Order-wide food fulfillment flattens delivery vs pickup destinations',
      body: [
        'In <code>incomplete</code> state, Mission Roastery’s <code>available_methods[]</code> offers delivery and pickup. Unlike retail’s item-level <code>groups[]</code>, <code>dev.ucp.food.fulfillment</code> applies one order-wide method to the whole order.',
        'Its <code>destination</code> discriminates by type: delivery uses Platform-authored <code>delivery_destination</code> (<code>delivery_address</code> via <code>address</code> or <code>geo</code>), whereas pickup uses response-only <code>location_destination</code> (<code>business_location</code>, <code>ucp_request: "omit"</code>).',
        'Maya picks café pickup, so Compass sends <code>{ type: "pickup" }</code>. Mission Roastery echoes its storefront location, <code>0</code>-cent fee, and a <code>15</code>-minute prep window.',
      ],
      callout: {
        kind: 'insight',
        text: 'Because dishes from one kitchen travel together, food fulfillment omits <code>groups[]</code> and attaches <code>options[]</code> directly to <code>methods[0]</code>.',
      },
      changes: [
        '+ Order-Wide Fulfillment zone, Delivery Path, Pickup Location & Food vs shopping fulfillment panel',
        '− dev.ucp.food.checkout zone, Line 1: Coffee + 2 Mods, Line 2: Croissant & Line item & modifier rules panel',
        '~ Prep window unset → 15 min',
        '~ Kitchen sync incomplete → pickup_set',
      ],
      metrics: { mods: 2, tipCents: 0, prepMin: 15, state: 'pickup_set' },
      scene: scene(
        {
          maya: maya({ sub: 'picks café pickup' }),
          compass: compass({ sub: 'PUT type: "pickup"' }),
          fulZone: zone(388, 174, 264, 248, 'Order-Wide Fulfillment', {
            tone: 'teal',
            sub: 'methods[0]',
          }),
          delivDest: box(388, 120, 'Delivery Path', {
            icon: 'truck',
            tone: 'slate',
            state: 'dim',
            sub: 'delivery_destination',
          }),
          pickupDest: box(388, 236, 'Pickup Location', {
            icon: 'box',
            tone: 'teal',
            sub: 'location_destination · 0¢',
            tags: [tag('business_location', 'green')],
          }),
          roastery: roastery({ sub: 'fills destination' }),
          fulPanel: panel(394, 408, 'Food vs shopping fulfillment', [
            '+ Order-wide: no groups[] layer',
            '+ delivery: Platform writes addr',
            '+ pickup: ucp_request = "omit"',
            '+ Response: est_mission_01 + 15m',
            '# 1 bag from 1 kitchen',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'pickup', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToDel: link('compass', 'delivDest', { label: 'unused', fromSide: 'r', fromShift: -10, toSide: 'l', style: 'off', tone: 'slate' }),
          cToPick: link('compass', 'pickupDest', { label: 'type: pickup', fromSide: 'r', fromShift: 10, toSide: 'l', tone: 'teal' }),
          pickToR: link('pickupDest', 'roastery', { label: '0¢ · 15m', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToPick', 'pickToR'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.85 }],
      ),
    },
    {
      short: 'Prep window',
      chapter: 'technique',
      title: 'ASAP vs scheduled timing and handoff preferences manage kitchen slots',
      body: [
        'Omitting <code>requested_fulfillment_time</code> requests ASAP prep, returning Mission Roastery’s <code>15</code>-minute option via <code>earliest_fulfillment_time</code> and <code>latest_fulfillment_time</code>.',
        'Sending an RFC 3339 timestamp requests a scheduled slot. If the café’s slot is full or closed, Mission Roastery keeps prior state and returns recoverable <code>fulfillment_time_unavailable</code> plus nearest <code>options[]</code>.',
        'Methods also advertise handoff <code>preference_options[]</code> and courier or pickup <code>notes</code>. Compass selects Counter Pickup (<code>pref_counter</code>); if Curbside is paused, it drops with <code>preference_option_unavailable</code> without blocking <code>ready_for_complete</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Keep food prep notes in <code>line_items[].note</code> and pickup or gate instructions in <code>fulfillment.methods[].notes</code>.',
      },
      changes: [
        '+ Kitchen Scheduler, Handoff Prefs & Timing & handoff preferences panel',
        '− Order-Wide Fulfillment zone, Delivery Path, Pickup Location & Food vs shopping fulfillment panel',
        '~ Kitchen sync pickup_set → ready_for_complete',
      ],
      metrics: { mods: 2, tipCents: 0, prepMin: { v: 15, tone: 'good' }, state: 'ready_for_complete' },
      scene: scene(
        {
          maya: maya({ sub: 'ASAP · Counter' }),
          compass: compass({ sub: 'omit time = ASAP' }),
          schedBox: box(394, 110, 'Kitchen Scheduler', {
            icon: 'clock',
            tone: 'teal',
            sub: 'ASAP · 15 min ready slot',
            tags: [tag('opt_pickup_asap', 'green')],
          }),
          prefBox: box(394, 242, 'Handoff Prefs', {
            icon: 'filter',
            tone: 'blue',
            sub: 'pref_counter vs pref_curbside',
            tags: [tag('Counter Pickup', 'teal')],
          }),
          roastery: roastery({ sub: 'available_methods[]' }),
          schedPanel: panel(394, 398, 'Timing & handoff preferences', [
            '+ Omit requested_time -> ASAP',
            '! Bad slot -> recoverable + alts',
            '+ selected_option_id sets window',
            '+ preference_options[]: counter',
            '# Unavailable pref -> warn only',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'ASAP + shelf', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToSch: link('compass', 'schedBox', { label: 'ASAP check', fromSide: 'r', fromShift: -10, toSide: 'l', tone: 'teal' }),
          cToPref: link('compass', 'prefBox', { label: 'pref_counter', fromSide: 'r', fromShift: 10, toSide: 'l', tone: 'blue' }),
          schToR: link('schedBox', 'roastery', { label: '15 min slot', fromSide: 'r', toSide: 'l', toShift: -10, tone: 'orange', heads: 'both' }),
          prefToR: link('prefBox', 'roastery', { label: 'honored', fromSide: 'r', toSide: 'l', toShift: 10, tone: 'teal', heads: 'both' }),
        },
        [
          { path: ['mToC', 'cToSch', 'schToR'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['cToPref', 'prefToR'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Tip options',
      chapter: 'technique',
      title: 'Tip options and custom amounts settle gratuity under MoR control',
      body: [
        'Mission Roastery enables <code>dev.ucp.food.tip</code> and returns <span class="term">tip option</span>s: Business-suggested gratuity presets inside <code>tip.options[]</code>. Each entry carries <code>id</code>, <code>unit</code> (<code>percentage</code> or <code>absolute</code>), and <code>amount</code> (<code>10%</code>, <code>15%</code>, or <code>200</code> cents).',
        'Under <code>tip.json</code>’s <code>oneOf</code> schema, Compass submits either <code>selected_option_id</code> (update-only) or <code>custom_amount</code> (<code>0</code> for no tip), never both.',
        'Maya enters <code>custom_amount: 200</code> (<code>200</code> cents). Keeping MoR pricing control, Mission Roastery resolves <code>totals[]</code>: <code>1050</code> cents subtotal, <code>84</code> cents tax, and <code>200</code> cents tip total <code>1334</code> cents. Every <code>type: "tip"</code> entry requires <code>display_text</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Businesses compute percentage tips against the pre-discount <code>subtotal</code>, and clear <code>selected_option_id</code> with a <code>notice</code> if switching delivery and pickup invalidates presets.',
      },
      changes: [
        '+ Tip Selector, Totals Ledger & tip.json & totals[] rules panel',
        '− Kitchen Scheduler, Handoff Prefs & Timing & handoff preferences panel',
        '~ Tip cents 0 → 200',
        '~ Kitchen sync ready_for_complete → tip_resolved',
      ],
      metrics: { mods: 2, tipCents: { v: 200, tone: 'good' }, prepMin: 15, state: 'tip_resolved' },
      scene: scene(
        {
          maya: maya({ sub: 'gives 200¢ tip' }),
          compass: compass({ sub: 'custom_amount: 200' }),
          tipBox: box(394, 110, 'Tip Selector', {
            icon: 'card',
            tone: 'teal',
            sub: '10% · 15% · $2.00 | custom',
            tags: [tag('oneOf: preset OR custom', 'green')],
          }),
          totalsBox: box(394, 242, 'Totals Ledger', {
            icon: 'table',
            tone: 'orange',
            sub: '1050¢ + 84¢ tax + 200¢ tip',
            tags: [tag('total: 1334¢', 'green')],
          }),
          roastery: roastery({ sub: 'MoR computes totals[]' }),
          tipPanel: panel(394, 398, 'tip.json & totals[] rules', [
            '+ options[]: % or absolute minor',
            '! oneOf: option_id XOR custom_amt',
            '+ % base = pre-discount subtotal',
            '+ totals tip MUST set display_text',
            '# Switch method clears option_id',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: '200¢ tip', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToTip: link('compass', 'tipBox', { label: 'PUT tip', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          tipToTot: link('tipBox', 'totalsBox', { label: 'resolves', fromSide: 'b', toSide: 't', tone: 'teal' }),
          totToR: link('totalsBox', 'roastery', { label: '1334¢ total', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToTip', 'tipToTot', 'totToR'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Complete',
      chapter: 'technique',
      title: 'Shared UCP payment handlers place the kitchen ticket and tracking link',
      body: [
        'At <code>ready_for_complete</code>, food checkout reuses UCP’s shared payment rails instead of inventing a custom wallet stack. Compass retrieves a VaultPay token matching <code>ucp.payment_handlers</code> and shows Maya the final <code>totals[]</code>.',
        'Compass sends <code>POST /checkout-sessions/{id}/complete</code> with <code>Idempotency-Key</code> and <code>UCP-Agent</code> (handling any <code>actions{}</code> step-up if present).',
        'Mission Roastery captures <code>1334</code> cents via ClearSettle, prints the espresso bar ticket, and returns <code>status: "completed"</code>. The response includes <code>order.id</code>, counter tag <code>order.label</code> (<code>"#42"</code>), <code>order.tracking_url</code>, and committed timing.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>order.label</code> gives baristas and buyers a shoutable counter tag (<code>#42</code>), while required <code>order.tracking_url</code> tracks live prep.',
      },
      changes: [
        '+ VaultPay, Complete & POS, ClearSettle & order_confirmation.json panel',
        '− Tip Selector, Totals Ledger & tip.json & totals[] rules panel',
        '~ Kitchen sync tip_resolved → completed',
      ],
      metrics: { mods: 2, tipCents: 200, prepMin: 15, state: { v: 'completed', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'confirms 1334¢' }),
          compass: compass({ sub: 'Idempotency-Key' }),
          vaultpay: box(394, 110, 'VaultPay', {
            icon: 'key',
            tone: 'violet',
            sub: 'payment_handlers token',
          }),
          completeGate: box(394, 242, 'Complete & POS', {
            icon: 'cart',
            tone: 'orange',
            sub: 'POST .../complete',
            tags: [tag('#42 · tracking_url', 'green')],
          }),
          roastery: roastery({ y: 112, sub: 'MoR · Order #42' }),
          clearsettle: box(704, 242, 'ClearSettle', {
            icon: 'bank',
            tone: 'green',
            sub: 'PSP · captures 1334¢',
          }),
          ordPanel: panel(394, 398, 'order_confirmation.json', [
            '+ status: "completed" (immutable)',
            '+ order.id: "ord_food_4209"',
            '+ order.label: "#42" (callout)',
            '+ order.tracking_url: live page',
            '+ earliest/latest_fulfillment_time',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'pay 1334¢', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToVp: link('compass', 'vaultpay', { label: 'get token', fromSide: 'r', fromShift: -8, toSide: 'l', tone: 'violet' }),
          vpToComp: link('vaultpay', 'completeGate', { label: 'tok_visa', fromSide: 'b', toSide: 't', tone: 'violet' }),
          cToComp: link('compass', 'completeGate', { label: 'POST /complete', fromSide: 'r', fromShift: 8, toSide: 'l', tone: 'blue' }),
          compToR: link('completeGate', 'roastery', { label: 'ticket #42', fromSide: 'r', fromShift: -8, toSide: 'l', tone: 'orange', heads: 'both' }),
          compToPsp: link('completeGate', 'clearsettle', { label: '1334¢', fromSide: 'r', fromShift: 8, toSide: 'l', tone: 'green', heads: 'both' }),
        },
        [
          { path: ['cToVp', 'vpToComp'], kind: 'token', rate: 0.8 },
          { path: ['mToC', 'cToComp', 'compToR'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['compToPsp'], kind: 'token', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'REST & MCP',
      chapter: 'insight',
      title: 'REST and MCP bindings share one food schema and safety envelope',
      body: [
        'Mission Roastery runs the exact same 5 operations (<code>create_checkout</code>, <code>get_checkout</code>, <code>update_checkout</code>, <code>complete_checkout</code>, <code>cancel_checkout</code>) over REST and MCP.',
        'MCP supplies <code>meta["ucp-agent"]</code>, requires <code>meta["idempotency-key"]</code> on complete and cancel, passes session <code>id</code> outside <code>checkout</code>, and returns identical JSON in <code>structuredContent</code>.',
        'Both bindings inherit <code>UCP-Agent</code>, <code>Idempotency-Key</code> replay protection, optional RFC 9421 signing, and unhideable <code>disclosure</code> warnings for allergens and <code>totals_changed</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Sharing headers, signing, and disclosure contracts across verticals lets one food core serve REST and MCP clients identically.',
      },
      changes: [
        '+ Transport Bindings zone, REST Binding, MCP Binding & REST vs MCP parity (Draft) panel',
        '− VaultPay, Complete & POS, ClearSettle & order_confirmation.json panel',
        '~ Kitchen sync completed → parity_ok',
      ],
      metrics: { mods: 2, tipCents: 200, prepMin: 15, state: { v: 'parity_ok', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'same confirmation' }),
          compass: compass({ sub: 'REST or MCP client' }),
          bindZone: zone(374, 174, 284, 248, 'Transport Bindings', {
            tone: 'blue',
            sub: 'Draft main@6ebfda2',
          }),
          restBind: box(374, 120, 'REST Binding', {
            icon: 'connector',
            tone: 'teal',
            sub: 'POST /checkout-sessions',
          }),
          mcpBind: box(374, 236, 'MCP Binding', {
            icon: 'code',
            tone: 'blue',
            sub: 'tools/call · Streamable',
          }),
          roastery: roastery({
            sub: '1 food core · headers',
            tags: [tag('100% parity', 'green')],
          }),
          parityPanel: panel(394, 408, 'REST vs MCP parity (Draft)', [
            '+ 5 ops: create/get/upd/comp/cncl',
            '+ REST: HTTP headers + JSON body',
            '+ MCP: meta{} + structuredContent',
            '+ Shared: Idempotency-Key & sigs',
            '+ Disclosures: allergens / price',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'orders', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToRest: link('compass', 'restBind', { label: 'HTTP', labelAt: 0.36, fromSide: 'r', fromShift: -10, toSide: 'l', tone: 'teal' }),
          cToMcp: link('compass', 'mcpBind', { label: 'JSON-RPC', labelAt: 0.36, fromSide: 'r', fromShift: 10, toSide: 'l', tone: 'blue' }),
          restToR: link('restBind', 'roastery', { label: 'create', labelAt: 0.66, fromSide: 'r', toSide: 'l', toShift: -10, tone: 'teal', heads: 'both' }),
          mcpToR: link('mcpBind', 'roastery', { label: 'tools/call', labelAt: 0.66, fromSide: 'r', toSide: 'l', toShift: 10, tone: 'blue', heads: 'both' }),
        },
        [
          { path: ['cToRest', 'restToR'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
          { path: ['mToC', 'cToMcp', 'mcpToR'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Draft limits',
      chapter: 'tradeoff',
      title: 'Draft churn, single-venue locking, and volatile kitchen capacity',
      body: [
        'Three practical trade-offs govern <code>dev.ucp.food.*</code>. First, <b>Draft (main@6ebfda2)</b> models are not frozen in a dated release and may change incompatibly.',
        'Second, single-establishment scoping blocks combining items from Mission Roastery and Hearth &amp; Roam’s Embarcadero café in one checkout, requiring separate sessions.',
        'Third, live prep windows expire fast: sold-out items (<code>out_of_stock</code>) and paused intake (<code>location_closed</code>) surface mid-service. Tip resets or <code>totals_changed</code> notices also force Platforms to re-confirm updated <code>totals[]</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never bypass buyer re-confirmation after a <code>totals_changed</code> disclosure or mix two restaurant locations into one food checkout.',
      },
      changes: [
        '+ Draft & Scope Guard, Embarcadero Blocked & Food Draft trade-offs panel',
        '− Transport Bindings zone, REST Binding, MCP Binding & REST vs MCP parity (Draft) panel',
        '~ Kitchen sync parity_ok → draft_limits',
      ],
      metrics: { mods: 2, tipCents: 200, prepMin: { v: 15, tone: 'warn' }, state: { v: 'draft_limits', tone: 'warn' } },
      scene: scene(
        {
          maya: maya({ sub: 'wants 2nd café too' }),
          compass: compass({ sub: 'tracks live drift' }),
          draftWarn: box(394, 110, 'Draft & Scope Guard', {
            icon: 'shield',
            tone: 'amber',
            sub: 'Draft churn · live kitchen',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          secondCafe: box(394, 242, 'Embarcadero Blocked', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'cannot mix 2 kitchens',
          }),
          roastery: roastery({ sub: 'out_of_stock / totals' }),
          tradePanel: panel(394, 398, 'Food Draft trade-offs', [
            '! Draft main@6ebfda2: may change',
            '! 1 venue/session: no cross-café',
            '! 86d items or paused intake',
            '! totals_changed requires review',
            '+ 6h default TTL; live reprice',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'add pastry', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToGuard: link('compass', 'draftWarn', { label: 'reprice check', fromSide: 'r', fromShift: -10, toSide: 'l', style: 'dashed', tone: 'amber' }),
          cToSec: link('compass', 'secondCafe', { label: '2nd café', fromSide: 'r', fromShift: 10, toSide: 'l', style: 'fail' }),
          guardToR: link('draftWarn', 'roastery', { label: 'live state', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['mToC', 'cToGuard', 'guardToR'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.75 },
          { path: ['cToSec'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: Draft food checkout, dish modifiers, fulfillment, and tips',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Draft status (main@6ebfda2):</b> Service <code>dev.ucp.food</code>, <code>dev.ucp.food.checkout</code>, <code>dev.ucp.food.fulfillment</code>, and <code>dev.ucp.food.tip</code> are post-<code>v2026-08-25</code> working drafts.</li>'
          + '<li><b>Single-establishment &amp; modifiers:</b> One session binds to one <code>food_establishment</code>. Priced and <code>$0</code> items live in <code>modifications[]</code>, while verbatim <code>note</code> text never alters prices.</li>'
          + '<li><b>Order-wide fulfillment:</b> One method covers the whole order without <code>groups[]</code>, pairing <code>delivery_address</code> vs response-only <code>business_location</code>, ASAP vs scheduled slots, and handoff preferences.</li>'
          + '<li><b>Tip &amp; MoR pricing:</b> Presets use percentage or minor units under a <code>oneOf</code> constraint against <code>custom_amount</code>, with Mission Roastery pricing <code>totals[]</code> and required <code>display_text</code>.</li>'
          + '<li><b>Shared core &amp; trade-offs:</b> REST and MCP reuse <code>payment_handlers</code>, <code>Idempotency-Key</code>, <code>UCP-Agent</code>, <code>order.label</code>, and <code>order.tracking_url</code> while Draft schemas evolve.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Lodging Booking: Stays, Rate Plans &amp; Cancellations (Draft)</b>. Applying UCP’s shared primitives to hotel stays, occupancy, rate plans, and cancellation rules.',
      },
      changes: [
        '+ Food Checkout Stack & Draft main@6ebfda2 summary panel',
        '− Draft & Scope Guard, Embarcadero Blocked & Food Draft trade-offs panel',
        '~ Kitchen sync draft_limits → completed',
      ],
      metrics: {
        mods: { v: 2, tone: 'good' },
        tipCents: { v: 200, tone: 'good' },
        prepMin: { v: 15, tone: 'good' },
        state: { v: 'completed', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'coffee + croissant' }),
          compass: compass({ sub: 'REST · MCP parity' }),
          foodHub: box(394, 178, 'Food Checkout Stack', {
            icon: 'merge',
            tone: 'teal',
            sub: 'mods · fulfill · tip',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          roastery: roastery({ sub: 'MoR · #42 + tracking' }),
          recapPanel: panel(394, 386, 'Draft main@6ebfda2 summary', [
            '+ 1 food_establishment per session',
            '+ modifications[] priced; note free',
            '+ delivery_address vs business_loc',
            '+ tip oneOf preset vs custom_amt',
            '# Reuses payments, sigs & REST/MCP',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'orders café', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToHub: link('compass', 'foodHub', { label: 'Draft APIs', tone: 'blue' }),
          hubToR: link('foodHub', 'roastery', { label: 'ticket #42', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToHub', 'hubToR'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.85 }],
      ),
    },
  ],
};
