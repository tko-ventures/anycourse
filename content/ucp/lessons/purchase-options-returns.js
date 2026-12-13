import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// plus the Draft (main@6ebfda2) Purchase Options and Return Policy extensions.
const maya = (o = {}) =>
  box(96, 84, 'Maya', { icon: 'user', tone: 'slate', ...o });

const compass = (o = {}) =>
  box(96, 210, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const hearth = (o = {}) =>
  box(702, 168, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'MoR · kettle & coffee', ...o });

export default {
  id: 'purchase-options-returns',
  title: 'Purchase Options, Subscriptions & Return Policies (Draft)',
  summary: 'Draft recurring coffee options, schedules, disclosures, and structured return policies (main@6ebfda2).',
  minutes: 10,
  level: 'intermediate',
  metrics: [
    { key: 'modes', label: 'Purchase modes' },
    { key: 'retDays', label: 'Return window', unit: 'days' },
    { key: 'clear', label: 'Policy clarity' },
    { key: 'cadence', label: 'Delivery cycle' },
  ],
  legend: ['ucp', 'profile', 'query', 'fail'],
  goals: [
    { text: 'Why flat prices and prose links hide subscriptions and return exclusions', step: 2 },
    { text: 'How purchase options advertise choices and echo selections across five capabilities', step: 3 },
    { text: 'How subscription schedules, policies, and disclosures bind recurring orders', step: 4 },
    { text: 'How Draft return policies structure eligibility, item overrides, and channel fees', step: 7 },
    { text: 'How Orders snapshot terms, resolve deadlines, and bound Draft trade-offs', step: 8 },
  ],
  quiz: [
    {
      q: 'Hearth &amp; Roam offers Whole-Bean Coffee as <code>po_once</code> (<code>1800</code> cents) and <code>po_biweekly</code> (<code>1530</code> cents). If Compass omits <code>selected_purchase_option_id</code>, or if <code>po_biweekly</code> is withdrawn while Maya checks out, what must Hearth &amp; Roam do?',
      options: [
        'Pick po_biweekly by default for lower cost, and switch silently to a monthly plan on withdrawal',
        'Reject the line at cart creation if omitted, and keep the old 1530-cent subscription frozen on withdrawal',
        'Default to po_once when omitted, and fall back to po_once with purchase_option_changed on withdrawal',
        'Merge both options into one discount line, and automatically substitute any remaining subscription',
      ],
      answer: 2,
      why: 'Under <code>dev.ucp.shopping.purchase_options</code>, when a one-time option exists it must be first as default without <code>schedules</code> so buyers never subscribe silently. If a recurring option stops resolving, the Business emits a <code>purchase_option_changed</code> warning and falls back to one-time (or holds checkout <code>incomplete</code> with <code>purchase_option_unavailable</code> if none exists) rather than swapping subscriptions.',
    },
    {
      q: 'Maya selects <code>po_biweekly</code> (<code>1530</code> cents every <code>P2W</code> until cancelled) and pays today’s entire <code>8030</code>-cent checkout using an immediate-only gift card under Split Payments, without submitting a card. What happens on completion?',
      options: [
        'Hearth &amp; Roam rejects completion at $.payment.instruments because subscriptions require a retained off-session instrument',
        'Hearth &amp; Roam completes today’s order and skips the disclosure warning since today’s total is covered',
        'Compass generates recurring order dates from interval: "P2W" and converts the gift card into a card token',
        'The omitted ends_at field limits the subscription to one recurring shipment billed only if gift-card funds remain',
      ],
      answer: 0,
      why: 'A checkout carrying a subscription policy must include a payment instrument the Business can charge after completion (submitted without an <code>amount</code> under Split Payments), even if today’s total is covered by a gift card or is <code>0</code>. Omitting <code>ends_at</code> on the final schedule means orders continue until cancelled, and the Business owns calendar dates.',
    },
    {
      q: 'Hearth &amp; Roam sets a 30-day default return policy on Maya’s checkout (free <code>in_store</code> via channel-scoped untyped <code>amount: 0</code>, <code>1500</code> <code>basis_points</code> opened restocking, <code>500</code> cents <code>by_mail</code>), adds a mug override with <code>applies_to</code> and 14 days omitting <code>fees[]</code>, and marks coffee final sale. How do they resolve?',
      options: [
        'Mugs inherit the default 15% restocking fee, and coffee beans carry empty methods: [] and fees: []',
        'Mugs merge both 30-day and 14-day windows together, and coffee beans remain returnable for store credit',
        'Compass shows free returns on mugs because omitting fees[] guarantees $0, and ignores coffee’s disclosure',
        'Mugs get a 14-day window with unstated fees (no inheritance), while coffee uses not_accepted with no fees or methods',
      ],
      answer: 3,
      why: 'Under <code>dev.ucp.shopping.policy.return</code>, an <code>applies_to</code> override replaces the default completely and inherits nothing (so omitted <code>fees[]</code> means fees are unstated, never free: only an untyped <code>amount: 0</code> entry states zero fee, scoped to <code>methods</code> when overriding global fees). Coffee beans use <code>eligibility: { type: "not_accepted" }</code>, where the schema forbids <code>methods</code>, <code>supported_resolutions</code>, and <code>fees</code>.',
    },
    {
      q: 'Two days after Maya’s <code>6500</code>-cent kettle is delivered, Hearth &amp; Roam raises coffee subscription prices to <code>1650</code> cents in its catalog and resolves Maya’s kettle return deadline. What appears on Maya’s Order under <b>Draft (main@6ebfda2)</b>?',
      options: [
        'The Order updates coffee to 1650 cents via catalog lookup and drops the kettle’s original duration and anchor',
        'The Order freezes coffee’s 1530-cent purchase_option and adds RFC 3339 expires_at to the kettle’s preserved 30-day policy',
        'The Order removes policies[] because return policies and purchase_options are checkout-only structures',
        'The Order matches v2026-08-25 core schemas verbatim because both Draft extensions shipped inside v2026-08-25',
      ],
      answer: 1,
      why: 'Both extensions extend <code>dev.ucp.shopping.order</code> as <b>Draft (main@6ebfda2)</b> additions (outside <code>v2026-08-25</code>): the Order line preserves the frozen <code>purchase_option</code> snapshot from checkout, and Order <code>policies[]</code> retains the original terms while adding resolved <code>expires_at</code> once delivery occurs.',
    },
  ],
  steps: [
    {
      short: 'Draft setup',
      chapter: 'setup',
      title: 'Hearth & Roam enables Draft purchase options and return rules',
      body: [
        'Maya compares Hearth &amp; Roam’s <code>6500</code>-cent Pour-Over Kettle against Whole-Bean Coffee (<code>1800</code> cents one-time, or <code>15%</code> off every two weeks).',
        'In UCP <code>v2026-08-25</code>, core <code>policies[]</code> already exists and reserves the <code>dev.ucp.shopping.policy.return</code> string, while general terms sit in <code>links[]</code>.',
        'To carry recurring offers and structured return fields, Hearth &amp; Roam adds two <b>Draft (main@6ebfda2)</b> extensions: <code>dev.ucp.shopping.purchase_options</code> and <code>dev.ucp.shopping.policy.return</code>.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>Draft (main@6ebfda2)</code> schemas are post-<code>v2026-08-25</code> working drafts, badged separately from frozen release specs.',
      },
      metrics: { modes: 1, retDays: null, clear: 'links[] only', cadence: 'one-time' },
      scene: scene(
        {
          maya: maya({ sub: 'kettle + coffee' }),
          compass: compass({ sub: 'v2026-08-25 base' }),
          draftHub: box(400, 168, 'Draft Extensions', {
            icon: 'layers',
            tone: 'teal',
            sub: 'options + return rules',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          hearth: hearth({ sub: 'MoR · 6500¢ / 1800¢' }),
          setupPanel: panel(400, 386, 'Draft scope (main@6ebfda2)', [
            '> v2026-08-25: links[] + policies',
            '+ Draft: ...purchase_options',
            '+ Draft: ...policy.return schema',
            '# Kettle 6500c; Coffee 1800c/-15%',
            '# Pre-release; outside v2026-08-25',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'compares', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToHub: link('compass', 'draftHub', { label: 'negotiate', tone: 'blue' }),
          hubToH: link('draftHub', 'hearth', { label: 'catalog + cart', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToHub', 'hubToH'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.75 }],
      ),
    },
    {
      short: 'Flat pricing',
      chapter: 'problem',
      title: 'One-time checkout misses subscriptions and prose return exclusions',
      body: [
        'Before enabling Draft extensions, Compass reads only Hearth &amp; Roam’s flat one-time variant prices (<code>1800</code> cents for coffee, <code>6500</code> cents for the kettle).',
        'Without structured buying choices, Compass sees <code>1</code> mode and misses the <code>1530</code>-cent bi-weekly coffee plan (<code>15%</code> off).',
        'Return terms live in prose <code>links[]</code> web pages, so Compass parses <code>0</code> structured return days and misses final-sale rules on coffee beans.',
      ],
      callout: {
        kind: 'warn',
        text: 'Flat variant prices and unstructured HTML policy links force agents to miss recurring discounts or misstate final-sale exclusions.',
      },
      changes: [
        '+ Flat One-Time & Prose & Unstructured checkout gaps panel',
        '− Draft Extensions & Draft scope (main@6ebfda2) panel',
        '~ Return window none → 0 days',
        '~ Policy clarity links[] only → prose only',
      ],
      metrics: { modes: 1, retDays: { v: 0, tone: 'bad' }, clear: { v: 'prose only', tone: 'bad' }, cadence: 'one-time' },
      scene: scene(
        {
          maya: maya({ state: 'dim', sub: 'blind to terms' }),
          compass: compass({ sub: 'sees 1 mode only' }),
          flatBox: box(400, 168, 'Flat One-Time & Prose', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: '1800¢ flat · HTML links[]',
            tags: [tag('misses -15% & terms', 'red')],
          }),
          hearth: hearth({ state: 'down', tone: 'red', sub: 'offers hidden' }),
          gapPanel: panel(400, 386, 'Unstructured checkout gaps', [
            '! coffee: 1800c flat (hides 1530c)',
            '! cadence: one-time only (no 2 wk)',
            '! kettle: returns at /returns HTML',
            '! beans: final-sale hidden in FAQ',
          ]),
        },
        {
          cToFlat: link('compass', 'flatBox', { label: 'flat price', tone: 'blue' }),
          flatFail: link('flatBox', 'hearth', { label: 'prose only', style: 'fail' }),
        },
        [
          { path: ['cToFlat'], kind: 'query', rate: 1.0 },
          { path: ['flatFail'], kind: 'fail', rate: 1.1 },
        ],
      ),
    },
    {
      short: 'Buy options',
      chapter: 'solution',
      title: 'Purchase options span Catalog, Cart, Checkout, and Order',
      body: [
        'Hearth &amp; Roam enables <code>dev.ucp.shopping.purchase_options</code> (<b>Draft main@6ebfda2</b>), extending five capabilities: Catalog Search, Catalog Lookup, Cart, Checkout, and Order.',
        'A <span class="term">purchase option</span> is one addressable way to buy a variant, carrying <code>id</code>, <code>title</code>, and unit <code>price</code> inside <code>purchase_options[]</code>.',
        'Coffee lists <code>po_once</code> (<code>1800</code> cents, default first) and <code>po_biweekly</code> (<code>1530</code> cents, <code>2</code> modes). Compass submits <code>selected_purchase_option_id: "po_biweekly"</code>, and Hearth &amp; Roam echoes the repriced line.',
      ],
      callout: {
        kind: 'tip',
        text: 'When a one-time option exists, it must appear first as default without <code>schedules</code> so buyers never subscribe silently. Ordinary items like the kettle omit <code>purchase_options</code>.',
      },
      changes: [
        '+ 5-Surface Purchase Options zone, Catalog & Cart, Checkout & Order & purchase_options[] (Draft) panel',
        '− Flat One-Time & Prose & Unstructured checkout gaps panel',
        '~ Purchase modes 1 → 2',
        '~ Policy clarity prose only → prices clear',
        '~ Delivery cycle one-time → bi-weekly',
      ],
      metrics: { modes: { v: 2, tone: 'good' }, retDays: 0, clear: 'prices clear', cadence: 'bi-weekly' },
      scene: scene(
        {
          maya: maya({ sub: 'picks -15% coffee' }),
          compass: compass({ sub: 'sends option id' }),
          poZone: zone(400, 166, 336, 232, '5-Surface Purchase Options', {
            tone: 'teal',
            sub: 'Draft main@6ebfda2',
          }),
          catCart: box(400, 114, 'Catalog & Cart', {
            icon: 'search',
            tone: 'teal',
            sub: 'lists purchase_options[]',
          }),
          chkOrd: box(400, 224, 'Checkout & Order', {
            icon: 'cart',
            tone: 'orange',
            sub: 'echoes selected option',
            tags: [tag('po_biweekly · 1530¢', 'green')],
          }),
          hearth: hearth({ sub: 'reprices 1530¢' }),
          poPanel: panel(400, 396, 'purchase_options[] (Draft)', [
            '+ extends 5 caps (Catalog->Order)',
            '+ po_once: 1800c (default first)',
            '+ po_biweekly: 1530c (-15% subs)',
            '> selected_purchase_option_id',
            '# echoes 1530c; kettle omits list',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'picks -15%', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToCat: link('compass', 'catCart', { label: 'gets options', fromSide: 'r', fromShift: -8, toSide: 'l', tone: 'blue' }),
          catToChk: link('catCart', 'chkOrd', { label: 'picks id', fromSide: 'b', toSide: 't', tone: 'teal' }),
          chkToH: link('chkOrd', 'hearth', { label: '1530c line', fromSide: 'r', toSide: 'l', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToCat', 'catToChk', 'chkToH'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Schedules',
      chapter: 'technique',
      title: 'Subscription schedules and mandatory disclosures bind recurring terms',
      body: [
        'Because <code>po_biweekly</code> recurs, it carries a <span class="term">subscription schedule</span>: one recurring run with <code>description</code>, <code>totals[]</code>, optional <code>interval</code> (<code>P2W</code>), and <code>starts_at</code>.',
        'Today’s checkout settles the first bag (<code>1530</code> cents plus kettle). Omitting <code>ends_at</code> on the last schedule means deliveries repeat until Maya cancels.',
        'Hearth &amp; Roam pairs a <code>...policy.subscription</code> entry in <code>policies[]</code> with an unhideable <code>messages[]</code> warning (<code>presentation: "disclosure"</code>), and retains an off-session chargeable card.',
      ],
      callout: {
        kind: 'insight',
        text: 'Multi-phase subscriptions (such as a $0 trial or 3-month intro rate) stack consecutive objects inside <code>schedules[]</code>. Field <code>interval</code> states cadence while the Business owns calendar dates.',
      },
      changes: [
        '+ Schedules & Disclosures zone, Subscription Schedule, Sub Policy & Disclosure & subscription_schedule (Draft) panel',
        '− 5-Surface Purchase Options zone, Catalog & Cart, Checkout & Order & purchase_options[] (Draft) panel',
        '~ Policy clarity prices clear → sub disclosed',
        '~ Delivery cycle bi-weekly → every 2 wk',
      ],
      metrics: { modes: 2, retDays: 0, clear: { v: 'sub disclosed', tone: 'good' }, cadence: { v: 'every 2 wk', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'sees disclosure' }),
          compass: compass({ sub: 'renders unhidden', tags: [tag('disclosure pinned', 'green')] }),
          schedZone: zone(400, 166, 336, 232, 'Schedules & Disclosures', {
            tone: 'teal',
            sub: 'Draft main@6ebfda2',
          }),
          schedBox: box(400, 114, 'Subscription Schedule', {
            icon: 'clock',
            tone: 'teal',
            sub: 'P2W · 1530¢ · starts_at',
          }),
          discBox: box(400, 224, 'Sub Policy & Disclosure', {
            icon: 'shield',
            tone: 'amber',
            sub: '...policy.subscription + msg',
          }),
          hearth: hearth({ sub: 'retains card token' }),
          schedPanel: panel(400, 396, 'subscription_schedule (Draft)', [
            '+ interval: "P2W" (every 2 wk)',
            '+ totals: [{type:"total", 1530}]',
            '+ starts_at set; no ends_at=open',
            '+ msg presentation: "disclosure"',
            '# Business keeps off-session card',
          ]),
        },
        {
          hToSched: link('hearth', 'schedBox', { label: 'schedules[]', fromSide: 'l', fromShift: -10, toSide: 'r', tone: 'orange' }),
          hToDisc: link('hearth', 'discBox', { label: 'policy + msg', fromSide: 'l', fromShift: 10, toSide: 'r', tone: 'amber' }),
          schedToC: link('schedBox', 'compass', { label: 'P2W terms', fromSide: 'l', toSide: 'r', toShift: -10, tone: 'teal' }),
          discToC: link('discBox', 'compass', { label: 'must show', fromSide: 'l', toSide: 'r', toShift: 10, tone: 'amber' }),
          cToM: link('compass', 'maya', { label: 'agrees', fromSide: 't', toSide: 'b', tone: 'slate' }),
        },
        [
          { path: ['hToSched', 'schedToC', 'cToM'], kind: 'ucp', rate: 0.75 },
          { path: ['hToDisc', 'discToC'], kind: 'profile', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Prose rules',
      chapter: 'problem',
      title: 'Core policies lack structured return windows, fees, and exclusions',
      body: [
        'Maya now inspects return terms before paying for her <code>6500</code>-cent Pour-Over Kettle and <code>1530</code>-cent Whole-Bean Coffee.',
        'In <code>v2026-08-25</code>, core <code>policies[]</code> carries only <code>type</code>, prose <code>description</code>, <code>applies_to</code>, and <code>url</code>. Without a formal return schema, Compass parses <code>0</code> return days.',
        'Compass cannot compare the kettle’s <code>30</code>-day opened-box restocking fee against free store drop-off, nor warn that perishable beans are final sale.',
      ],
      callout: {
        kind: 'warn',
        text: 'Core <code>policies[]</code> in <code>v2026-08-25</code> reserves the <code>dev.ucp.shopping.policy.return</code> string, yet leaves return windows, fees, and non-returnable flags unstructured.',
      },
      changes: [
        '+ Prose Return Rules & Why v2026-08-25 prose stalls agents panel',
        '− Schedules & Disclosures zone, Subscription Schedule, Sub Policy & Disclosure & subscription_schedule (Draft) panel',
        '~ Policy clarity sub disclosed → unstructured',
      ],
      metrics: { modes: 2, retDays: { v: 0, tone: 'bad' }, clear: { v: 'unstructured', tone: 'bad' }, cadence: 'every 2 wk' },
      scene: scene(
        {
          maya: maya({ sub: 'return rules?' }),
          compass: compass({ sub: 'cannot parse prose' }),
          prosePol: box(400, 168, 'Prose Return Rules', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'description text only',
            tags: [tag('0 structured fields', 'red')],
          }),
          hearth: hearth({ state: 'dim', sub: '30d vs final sale' }),
          prosePanel: panel(400, 386, 'Why v2026-08-25 prose stalls agents', [
            '! description: "30d, 15% fee..."',
            '! no not_accepted machine signal',
            '! no structured duration or anchor',
            '! no channel fees[] vs $0 store',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'return rules?', fromSide: 'b', toSide: 't', tone: 'slate' }),
          hToProse: link('hearth', 'prosePol', { label: 'prose text', tone: 'orange' }),
          proseFail: link('prosePol', 'compass', { label: 'unparsed', style: 'fail' }),
        },
        [
          { path: ['mToC'], kind: 'query', rate: 0.7 },
          { path: ['hToProse'], kind: 'profile', rate: 0.8 },
          { path: ['proseFail'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Return spec',
      chapter: 'solution',
      title: 'Draft return policy extension structures eligibility, methods, and resolutions',
      body: [
        'Hearth &amp; Roam enables <code>dev.ucp.shopping.policy.return</code> (<b>Draft main@6ebfda2</b>), formalizing a <span class="term">return policy</span> across Catalog Search, Catalog Lookup, Cart, Checkout, and Order.',
        'Each entry adds optional structured fields onto core <code>policies[]</code>: <code>eligibility</code>, guaranteed <code>supported_resolutions[]</code> (such as <code>original_payment_method</code> and <code>exchange</code>), return <code>methods[]</code> (<code>in_store</code>, <code>by_mail</code>), and <code>fees[]</code>.',
        'The default sets <code>eligibility.type</code> to <code>"window"</code> with required <code>duration: "P30D"</code> and <code>anchor: "delivered"</code>, giving Maya a <code>30</code>-day minimum.',
      ],
      callout: {
        kind: 'tip',
        text: 'Eligibility kinds are <code>window</code> (requires both <code>duration</code> and <code>anchor</code>: <code>purchased</code>, <code>fulfilled</code>, or <code>delivered</code>), <code>unlimited</code>, and <code>not_accepted</code>. Omitting <code>eligibility</code> implies neither unlimited nor non-returnable.',
      },
      changes: [
        '+ Return Policy Schema & policy_return.json (Draft) panel',
        '− Prose Return Rules & Why v2026-08-25 prose stalls agents panel',
        '~ Return window 0 → 30 days',
        '~ Policy clarity unstructured → 30d + terms',
      ],
      metrics: { modes: 2, retDays: { v: 30, tone: 'good' }, clear: { v: '30d + terms', tone: 'good' }, cadence: 'every 2 wk' },
      scene: scene(
        {
          maya: maya({ sub: '30d from delivery' }),
          compass: compass({ sub: 'reads P30D + rules' }),
          retBox: box(400, 168, 'Return Policy Schema', {
            icon: 'registry',
            tone: 'teal',
            sub: 'dev.ucp.shopping.policy.return',
            tags: [tag('30d · Draft main@6ebfda2', 'green')],
          }),
          hearth: hearth({ sub: '5 caps · omit req' }),
          retPanel: panel(400, 386, 'policy_return.json (Draft)', [
            '+ eligibility: window (P30D)',
            '+ anchor: delivered | not_accepted',
            '+ resolutions: orig_pmt, exchange',
            '+ methods: in_store, by_mail',
            '# response-only; description req',
          ]),
        },
        {
          hToRet: link('hearth', 'retBox', { label: 'policies[]', tone: 'orange' }),
          retToC: link('retBox', 'compass', { label: '30d + terms', tone: 'teal' }),
          cToM: link('compass', 'maya', { label: 'clear terms', fromSide: 't', toSide: 'b', tone: 'slate' }),
        },
        [{ path: ['hToRet', 'retToC', 'cToM'], kind: 'profile', rate: 0.85 }],
      ),
    },
    {
      short: 'Item & fees',
      chapter: 'technique',
      title: 'Item targeting overrides defaults and channel fees state maximums',
      body: [
        'Next, Hearth &amp; Roam adds an item-scoped override using <code>applies_to: ["$.line_items[0]"]</code> to mark Whole-Bean Coffee <code>not_accepted</code>, paired with a mandatory final-sale <code>disclosure</code> warning.',
        'Because <code>not_accepted</code> forbids return terms, the schema rejects <code>supported_resolutions</code>, <code>methods</code>, or <code>fees</code> on that entry. Overrides replace defaults completely without inheriting omitted fields.',
        'On the Kettle’s <code>30</code>-day policy, <code>fees[]</code> sets <code>1500</code> <code>basis_points</code> (<code>15%</code>, capped by <code>max_amount</code>) for opened restocking. It adds <code>500</code> cents return shipping <code>by_mail</code>, while a channel-scoped untyped <code>{ methods: ["in_store"], amount: 0 }</code> guarantees free drop-off.',
      ],
      callout: {
        kind: 'warn',
        text: 'Only an untyped <code>amount: 0</code> entry guarantees zero fees on a channel (scoped via <code>methods</code> when global fees exist); omitting <code>fees[]</code> means unstated, not free. Percentages use <code>basis_points</code> (<code>1500</code> = 15%), never mixed with <code>amount</code>.',
      },
      changes: [
        '+ Policy Targeting & Fees zone, Coffee Override, Kettle Default & applies_to & fees[] (Draft) panel',
        '− Return Policy Schema & policy_return.json (Draft) panel',
        '~ Policy clarity 30d + terms → targeted + fees',
      ],
      metrics: { modes: 2, retDays: 30, clear: { v: 'targeted + fees', tone: 'good' }, cadence: 'every 2 wk' },
      scene: scene(
        {
          maya: maya({ sub: 'coffee vs kettle' }),
          compass: compass({ sub: 'resolves per line' }),
          targZone: zone(400, 166, 336, 232, 'Policy Targeting & Fees', {
            tone: 'teal',
            sub: 'no inheritance',
          }),
          coffeePol: box(400, 114, 'Coffee Override', {
            icon: 'alert',
            tone: 'amber',
            sub: '$.line_items[0] · not_accepted',
          }),
          kettlePol: box(400, 224, 'Kettle Default', {
            icon: 'table',
            tone: 'teal',
            sub: 'root · 15% restock · $0 store',
            tags: [tag('30d · max fees', 'green')],
          }),
          hearth: hearth({ sub: '2 return entries' }),
          feePanel: panel(400, 396, 'applies_to & fees[] (Draft)', [
            '+ line[0]: not_accepted + msg',
            '+ default: 30d from delivered',
            '+ ...fee.restocking: 1500 bps',
            '+ by_mail: 500c | in_store: amt 0',
            '# override omits -> not inherited',
          ]),
        },
        {
          hToBeans: link('hearth', 'coffeePol', { label: 'not_accepted', fromSide: 'l', fromShift: -10, toSide: 'r', tone: 'amber' }),
          hToKettle: link('hearth', 'kettlePol', { label: 'default + fees', fromSide: 'l', fromShift: 10, toSide: 'r', tone: 'orange' }),
          beansToC: link('coffeePol', 'compass', { label: 'final sale', fromSide: 'l', toSide: 'r', toShift: -10, tone: 'amber' }),
          kettleToC: link('kettlePol', 'compass', { label: 'max 1475c / 0c', fromSide: 'l', toSide: 'r', toShift: 10, tone: 'teal' }),
          cToM: link('compass', 'maya', { label: 'per-item view', fromSide: 't', toSide: 'b', tone: 'slate' }),
        },
        [
          { path: ['hToBeans', 'beansToC', 'cToM'], kind: 'ucp', rate: 0.65 },
          { path: ['hToKettle', 'kettleToC'], kind: 'profile', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Order & drift',
      chapter: 'technique',
      title: 'Orders snapshot terms, resolve deadlines, and guard against option drift',
      body: [
        'When Maya completes checkout, <code>dev.ucp.shopping.order</code> freezes the coffee line’s <code>purchase_option</code> (<code>1530</code> cents plus <code>schedules[]</code>) even if catalog terms later change.',
        'Order <code>policies[]</code> re-targets both policy types to Order lines. After kettle delivery, Hearth &amp; Roam adds the resolved <code>expires_at</code> deadline to that <code>30</code>-day copy.',
        'If an option changes mid-checkout, Hearth &amp; Roam emits <code>purchase_option_changed</code>. It never silently switches subscriptions, falling back to one-time or holding <code>incomplete</code> with <code>purchase_option_unavailable</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Resolving <code>expires_at</code> after delivery turns a relative <code>duration</code> + <code>anchor</code> into a fixed deadline without mutating the original checkout terms.',
      },
      changes: [
        '+ Order Snapshot & Order snapshot & drift guards panel',
        '− Policy Targeting & Fees zone, Coffee Override, Kettle Default & applies_to & fees[] (Draft) panel',
        '~ Policy clarity targeted + fees → order snapshot',
      ],
      metrics: { modes: 2, retDays: 30, clear: { v: 'order snapshot', tone: 'good' }, cadence: 'every 2 wk' },
      scene: scene(
        {
          maya: maya({ sub: 'manages at order' }),
          compass: compass({ sub: 'reads frozen order' }),
          ordBox: box(400, 168, 'Order Snapshot', {
            icon: 'db',
            tone: 'violet',
            sub: 'frozen option + policies',
            tags: [tag('expires_at resolved', 'green')],
          }),
          hearth: hearth({ sub: 'immutable record' }),
          ordPanel: panel(400, 386, 'Order snapshot & drift guards', [
            '+ line: frozen purchase_option',
            '+ policies[]: re-targeted to lines',
            '+ delivered -> adds expires_at UTC',
            '+ permalink_url -> sub management',
            '! drift -> purchase_option_changed',
          ]),
        },
        {
          hToOrd: link('hearth', 'ordBox', { label: 'complete', tone: 'orange' }),
          ordToC: link('ordBox', 'compass', { label: 'snapshot', tone: 'violet' }),
          cToM: link('compass', 'maya', { label: 'order link', fromSide: 't', toSide: 'b', tone: 'slate' }),
        },
        [{ path: ['hToOrd', 'ordToC', 'cToM'], kind: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Draft churn, off-session billing, and maximum-fee caveats',
      body: [
        'Three trade-offs govern these <b>Draft (main@6ebfda2)</b> contracts. First, schemas stay pre-release until frozen in a dated snapshot, so fields and rules can still evolve.',
        'Second, <code>dev.ucp.shopping.purchase_options</code> agrees to terms at checkout, leaving recurring billing, payment retries, pauses, and cancellations to payment handlers and merchant <code>permalink_url</code> flows.',
        'Third, return <code>fees[]</code> state estimated maximums, not exact final deductions, and partial-return exceptions demand exact <code>applies_to</code> paths because overrides inherit nothing from defaults.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never treat an elapsed <code>window</code> as non-returnable (only <code>not_accepted</code> states no returns) or display estimated maximum fees as final return charges.',
      },
      changes: [
        '+ Off-Session Lifecycle, Advisory Bounds & Draft & operational trade-offs panel',
        '− Order Snapshot & Order snapshot & drift guards panel',
        '~ Policy clarity order snapshot → advisory maxes',
        '~ Delivery cycle every 2 wk → off-session mgmt',
      ],
      metrics: { modes: 2, retDays: 30, clear: { v: 'advisory maxes', tone: 'warn' }, cadence: { v: 'off-session mgmt', tone: 'warn' } },
      scene: scene(
        {
          maya: maya({ sub: 'pauses or returns' }),
          compass: compass({ sub: 'tracks Draft drift' }),
          offSess: box(400, 108, 'Off-Session Lifecycle', {
            icon: 'clock',
            tone: 'amber',
            sub: 'billing · pause · cancel',
            tags: [tag('outside checkout', 'amber')],
          }),
          advisory: box(400, 224, 'Advisory Bounds', {
            icon: 'shield',
            tone: 'amber',
            sub: 'Draft churn · max fees[]',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          hearth: hearth({ sub: 'permalink + tokens' }),
          tradePanel: panel(400, 396, 'Draft & operational trade-offs', [
            '! Draft main@6ebfda2: may evolve',
            '! recurring charge/cancel off-spec',
            '! fees[] = max bound, not final',
            '! window expiry != not_accepted',
            '+ exact applies_to avoids leakage',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'manages sub', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToOff: link('compass', 'offSess', { label: 'permalink_url', fromSide: 'r', fromShift: -10, toSide: 'l', style: 'dashed', tone: 'amber' }),
          offToH: link('offSess', 'hearth', { label: 'card on file', fromSide: 'r', toSide: 'l', toShift: -10, style: 'dashed', tone: 'orange', heads: 'both' }),
          cToAdv: link('compass', 'advisory', { label: 'reads maxes', fromSide: 'r', fromShift: 10, toSide: 'l', style: 'dashed', tone: 'amber' }),
          advToH: link('advisory', 'hearth', { label: 'actual fee', fromSide: 'r', toSide: 'l', toShift: 10, style: 'dashed', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['mToC', 'cToOff', 'offToH'], kind: 'query', bounce: true, back: 'ucp', rate: 0.7 },
          { path: ['cToAdv', 'advToH'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: purchase options, schedules, and structured return policies (Draft)',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Draft status (main@6ebfda2):</b> Both <code>dev.ucp.shopping.purchase_options</code> and the multi-capability <code>dev.ucp.shopping.policy.return</code> schema are post-<code>v2026-08-25</code> drafts. Only base <code>policies[]</code> ships in <code>v2026-08-25</code>.</li>'
          + '<li><b>Purchase options across 5 capabilities:</b> Businesses list buying modes default-first across Catalog, Cart, Checkout, and Order. Platforms choose by opaque <code>selected_purchase_option_id</code>.</li>'
          + '<li><b>Schedules &amp; disclosures:</b> Recurring options add <code>schedules[]</code>, a <code>...policy.subscription</code> rule, an unhideable <code>disclosure</code> warning, and a retained payment instrument.</li>'
          + '<li><b>Return eligibility &amp; fees:</b> Return policies structure <code>window</code>, <code>unlimited</code>, or <code>not_accepted</code>, override defaults via <code>applies_to</code> without inheriting fields, and bound <code>fees[]</code>.</li>'
          + '<li><b>Order snapshots &amp; scope:</b> Orders freeze <code>purchase_option</code> and resolve <code>expires_at</code> after delivery, while billing and cancellations stay with the Business.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Orders, Signed Webhooks &amp; Adjustments</b>. Immutable order line items, fulfillment events, refunds, and signed webhook updates.',
      },
      changes: [
        '+ Draft Extensions Hub & Draft main@6ebfda2 summary panel',
        '− Off-Session Lifecycle, Advisory Bounds & Draft & operational trade-offs panel',
        '~ Policy clarity advisory maxes → snapshot + terms',
        '~ Delivery cycle off-session mgmt → every 2 wk',
      ],
      metrics: {
        modes: { v: 2, tone: 'good' },
        retDays: { v: 30, tone: 'good' },
        clear: { v: 'snapshot + terms', tone: 'good' },
        cadence: { v: 'every 2 wk', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'kettle 30d · 2wk' }),
          compass: compass({ sub: 'parses + discloses' }),
          hub: box(400, 168, 'Draft Extensions Hub', {
            icon: 'merge',
            tone: 'teal',
            sub: 'options + return rules',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          hearth: hearth({ sub: 'MoR · Order snapshot' }),
          recapPanel: panel(400, 386, 'Draft main@6ebfda2 summary', [
            '+ purchase_options: 5 caps + order',
            '+ schedules[]: P2W + disclosure',
            '+ return: window | not_accepted',
            '+ fees[]: basis_points / amount: 0',
            '# Order freezes terms + expires_at',
          ]),
        },
        {
          mToC: link('maya', 'compass', { label: 'orders safely', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cToHub: link('compass', 'hub', { label: 'selects + reads', tone: 'blue' }),
          hubToH: link('hub', 'hearth', { label: 'Order snapshot', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mToC', 'cToHub', 'hubToH'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.85 }],
      ),
    },
  ],
};
