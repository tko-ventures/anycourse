import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// plus Warehouse, Mission Roastery (BOPIS café), Alex’s address, and Digital Brew Guide
// (icons and tones per notes/ucp/plan.md).
const maya = (o = {}) =>
  box(96, 88, 'Maya', { icon: 'user', tone: 'slate', sub: 'San Francisco', ...o });

const compass = (o = {}) =>
  box(96, 212, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const warehouse = (o = {}) =>
  box(685, 84, 'Warehouse', { icon: 'truck', tone: 'teal', sub: 'Kettle 6500¢', ...o });

const mission = (o = {}) =>
  box(685, 196, 'Mission Roastery', { icon: 'box', tone: 'teal', sub: 'Beans 1800¢ · BOPIS', ...o });

const guide = (o = {}) =>
  box(685, 314, 'Digital Brew Guide', { icon: 'file', tone: 'slate', sub: '900¢ · PDF', ...o });

export default {
  id: 'fulfillment-extension',
  title: 'Fulfillment: Shipping, BOPIS & Multi-Group Delivery',
  summary: 'Extending checkout with shipping, BOPIS, merchant fulfillment groups, option selection, and split delivery.',
  minutes: 11,
  level: 'intermediate',
  checks: { ignore: ['long-text@step 5'] }, // $.fulfillment.methods[0].destinations[0] is a normative RFC 9535 JSONPath (>36 chars)
  metrics: [
    { key: 'groups', label: 'Fulfillment groups' },
    { key: 'shipCents', label: 'Shipping cents', unit: '¢' },
    { key: 'etaDays', label: 'ETA days', unit: 'days', better: 'lower' },
    { key: 'ready', label: 'Ready' },
  ],
  legend: ['ucp', 'profile', 'query', 'fail'],
  goals: [
    { text: 'Why flat-rate shipping breaks on physical items and BOPIS', step: 2 },
    { text: 'How fulfillment methods and business config extend checkout', step: 3 },
    { text: 'How shipping addresses and pickup location IDs bind destinations', step: 4 },
    { text: 'Why unreachable addresses fail recoverably without mutating checkout', step: 5 },
    { text: 'How merchant fulfillment groups and options price delivery', step: 7 },
    { text: 'How multi_destination and cart edits recompute totals to ready', step: 9 },
  ],
  quiz: [
    {
      q: 'Compass wants Maya to pick up her <code>250 g</code> coffee beans at <code>Mission Roastery</code> (<code>loc_mission</code> from Catalog). In <code>PUT /checkout-sessions/{id}</code>, Compass sends <code>type: "pickup"</code> and writes <code>destinations: [{ type: "business_location", id: "loc_mission" }]</code>. What happens?',
      options: [
        'Hearth &amp; Roam accepts the object in destinations[] and reserves the beans at Mission Roastery',
        'The request violates ucp_request: "omit" because pickup destinations[] are response-only; Compass must send selected_destination_id',
        'Hearth &amp; Roam converts the pickup method into a shipping method using Mission Roastery’s street address',
        'Compass must call POST /locations/lookup first because checkout rejects catalog location IDs',
      ],
      answer: 1,
      why: 'Under <code>fulfillment_method.json</code>, <code>pickup</code> sets <code>destinations[]</code> to <code>ucp_request: "omit"</code>. Platforms never write store objects into <code>destinations[]</code>; they submit the store ID via <code>selected_destination_id</code>, and checkout accepts any valid Business-scoped ID from Catalog or Location discovery.',
    },
    {
      q: 'Maya’s checkout currently ships her kettle to her valid SF home (<code>dest_home</code>). Compass submits an update moving the kettle to postal code <code>"00000"</code>, which Hearth &amp; Roam cannot deliver to. What must Hearth &amp; Roam return?',
      options: [
        'Replace the shipping method with Mission Roastery pickup automatically and advance status to ready_for_complete',
        'Store the invalid "00000" destination on the session, zero out shipping totals, and wait for buyer review',
        'Drop the Pour-Over Kettle from line_items[] so the remaining Digital Brew Guide can complete immediately',
        'Keep the prior dest_home state unchanged and return a recoverable address_undeliverable error targeting that method',
      ],
      answer: 3,
      why: 'Failed destination updates never mutate authoritative checkout state or silently swap destinations. Hearth &amp; Roam leaves the prior checkout intact and returns a <code>recoverable</code> error (such as <code>address_undeliverable</code>) pointing at the offending path so Compass can fix the address in band.',
    },
    {
      q: 'Maya’s cart has two physical items shipping from different warehouses under <code>type: "shipping"</code> plus the <code>Digital Brew Guide</code>. Compass omits <code>supports_multi_group</code> (default <code>false</code>) in its Platform Profile. How does Hearth &amp; Roam build <code>groups[]</code>?',
      options: [
        'It leaves the Digital Brew Guide unassigned and collapses both physical items into one shipping group',
        'It creates three groups under shipping: one per warehouse item plus a zero-dollar digital group',
        'It splits the two warehouses into two groups anyway and rejects checkout if Compass renders one',
        'It upgrades supports_multi_group to true automatically whenever items ship from separate warehouses',
      ],
      answer: 0,
      why: 'Fulfillment applies only to items needing physical delivery, so digital items need no method or group. When <code>supports_multi_group</code> is omitted or <code>false</code>, the Business must consolidate all items within that method into a single group (<code>groups.length === 1</code>).',
    },
    {
      q: 'Compass caches Maya’s <code>700</code>-cent Standard shipping quote and <code>option_id</code> when Maya edits her cart to add gift beans shipping to Alex’s address. Why does reusing that cached quote and skipping recomputation fail?',
      options: [
        'UCP forbids adding a second shipping method unless the cart uses the Cart capability instead',
        'Cached shipping quotes are allowed only when method_combinations lists ["shipping", "shipping"]',
        'Cart and destination changes invalidate merchant-computed groups[], options[], taxes, and totals[]',
        'Shipping option totals are fixed per item SKU, so only tax requires server-side recalculation',
      ],
      answer: 2,
      why: 'Because the Business owns grouping, packaging, and rate calculation, any line-item or destination change can alter <code>groups[]</code>, option availability, and taxes. Adding a second shipping address relies on <code>multi_destination</code> (not <code>method_combinations</code>, which pairs distinct types like shipping and pickup) and requires full server recomputation.',
    },
  ],
  steps: [
    {
      short: 'Digital OK',
      chapter: 'setup',
      title: 'Base checkout handles digital goods with fulfillment omitted',
      body: [
        'Maya asks Compass to buy Hearth &amp; Roam’s <code>Digital Brew Guide</code> (<code>900</code> cents). Compass opens a checkout session using base <code>dev.ucp.shopping.checkout</code> without any extensions.',
        'In <code>checkout.json</code>, the <code>fulfillment</code> object is optional. Pure digital orders need no postal address, shipping carrier, or local store.',
        'Hearth &amp; Roam skips delivery routing and sets <code>status</code> to <code>ready_for_complete</code> immediately with <code>0</code> groups, <code>0</code> cents shipping, and <code>0</code> days ETA.',
      ],
      callout: {
        kind: 'insight',
        text: 'Keeping <code>fulfillment</code> optional on base checkout avoids shipping ceremony on digital-only purchases.',
      },
      metrics: {
        groups: 0,
        shipCents: 0,
        etaDays: 0,
        ready: { v: 'ready_for_complete', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'base checkout' }),
          baseChk: box(370, 196, 'Base Checkout', {
            icon: 'cart',
            tone: 'orange',
            sub: 'dev.ucp.shopping.checkout',
          }),
          guide: guide({
            y: 196,
            tone: 'teal',
            sub: '900¢ · instant PDF',
            tags: [tag('no delivery', 'green')],
          }),
          setupPanel: panel(385, 412, 'Base checkout (digital only)', [
            '> line_items: [li_guide (900c)]',
            '+ fulfillment: omitted',
            '+ status: "ready_for_complete"',
            '# 0 groups, 0c shipping, 0d ETA',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'buy guide', fromSide: 'b', toSide: 't', tone: 'slate' }),
          createChk: link('compass', 'baseChk', { label: 'POST', tone: 'blue' }),
          deliver: link('baseChk', 'guide', { label: 'PDF ready', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['ask', 'createChk', 'deliver'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 }],
      ),
    },
    {
      short: 'Flat fee trap',
      chapter: 'problem',
      title: 'Adding physical items breaks flat-rate shipping and BOPIS',
      body: [
        'Maya now adds a <code>Pour-Over Kettle</code> (<code>6500</code> cents, warehouse-only) and <code>250 g</code> Whole-Bean Coffee (<code>1800</code> cents, stocked at <code>Mission Roastery</code>).',
        'Her coffee beans qualify for <span class="term">BOPIS</span> (Buy Online, Pick Up in Store), where a shopper buys online and collects stock at a local café.',
        'Without <code>dev.ucp.shopping.fulfillment</code>, Hearth &amp; Roam hardcodes one flat <code>shipping_cost: 700</code> field. It forces pickup beans into a <code>5</code>-day parcel and drags her digital guide along, blocking checkout.',
      ],
      callout: {
        kind: 'warn',
        text: 'One scalar shipping fee cannot mix warehouse delivery, zero-cost store pickup, and digital goods in one cart.',
      },
      changes: [
        '+ Flat Fee Hack, Warehouse, Mission Roastery & Flat shipping trap panel',
        '− Base Checkout & Base checkout (digital only) panel',
        '~ Shipping cents 0 → 700',
        '~ ETA days 0 → 5',
        '~ Ready ready_for_complete → blocked',
      ],
      metrics: {
        groups: 0,
        shipCents: { v: 700, tone: 'bad' },
        etaDays: { v: 5, tone: 'bad' },
        ready: { v: 'blocked', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ sub: '3-item cart' }),
          compass: compass({ sub: 'no fulfillment ext' }),
          flatHack: box(340, 196, 'Flat Fee Hack', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'shipping_cost: 700',
          }),
          warehouse: warehouse({ sub: 'Kettle 6500¢ · ship only' }),
          mission: mission({
            tone: 'red',
            state: 'down',
            tags: [tag('no pickup slot', 'red')],
          }),
          guide: guide({ state: 'dim', sub: '900¢ · mixed in' }),
          trapPanel: panel(385, 420, 'Flat shipping trap', [
            '! 1 field: shipping_cost = 700',
            '! No BOPIS store selection',
            '! Digital item pulled into box',
            '! Cannot split ship + pickup',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'ship + BOPIS', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendFlat: link('compass', 'flatHack', { label: 'POST 700¢', tone: 'blue' }),
          toWh: link('flatHack', 'warehouse', { fromShift: -12, mid: 0.16, labelAt: 0.65, label: '700¢ · 5d', tone: 'orange' }),
          failBopis: link('flatHack', 'mission', { label: 'no BOPIS', labelAt: 0.76, style: 'fail' }),
          dragGuide: link('flatHack', 'guide', { fromShift: 12, mid: 0.16, labelAt: 0.65, label: 'unused', style: 'dashed', tone: 'slate' }),
        },
        [
          { path: ['ask', 'sendFlat', 'toWh'], kind: 'ucp', rate: 0.7 },
          { path: ['sendFlat', 'failBopis'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Extension',
      chapter: 'solution',
      title: 'dev.ucp.shopping.fulfillment adds methods and config to UCP',
      body: [
        'Hearth &amp; Roam fixes this by negotiating <code>dev.ucp.shopping.fulfillment</code>, extending <code>dev.ucp.shopping.checkout</code> plus catalog search and lookup.',
        'Each <span class="term">fulfillment method</span> in <code>methods[]</code> models how and where specific <code>line_item_ids</code> are fulfilled, using types like <code>shipping</code> or <code>pickup</code>.',
        'In <code>/.well-known/ucp</code>, Hearth &amp; Roam declares <code>method_combinations: [["shipping", "pickup"]]</code> and <code>multi_destination</code>. Checkout also emits <code>available_methods[]</code> showing beans allow pickup today while the digital guide stays unassigned.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>method_combinations</code> governs mixing different types (<code>shipping</code> + <code>pickup</code>), while <code>multi_destination</code> permits multiple destinations for one type.',
      },
      changes: [
        '+ /.well-known/ucp, Fulfillment Ext & Fulfillment extension & config panel',
        '− Flat Fee Hack & Flat shipping trap panel',
        '~ Shipping cents 700 → unset',
        '~ ETA days 5 → unset',
        '~ Ready blocked → incomplete',
      ],
      metrics: {
        groups: 0,
        shipCents: null,
        etaDays: null,
        ready: 'incomplete',
      },
      scene: scene(
        {
          maya: maya({ sub: '3-item cart' }),
          compass: compass({ sub: 'negotiated ext' }),
          wellKnown: box(385, 88, '/.well-known/ucp', {
            icon: 'file',
            tone: 'teal',
            sub: 'business_fulfillment_config',
          }),
          fulExt: box(385, 212, 'Fulfillment Ext', {
            icon: 'layers',
            tone: 'orange',
            sub: 'dev.ucp.shopping.fulfillment',
          }),
          warehouse: warehouse({ sub: 'type: "shipping"' }),
          mission: mission({
            sub: 'Beans · BOPIS today',
            tags: [tag('available_methods', 'green')],
          }),
          guide: guide({ state: 'dim', sub: 'unassigned (digital)' }),
          extPanel: panel(385, 420, 'Fulfillment extension & config', [
            '+ extends: checkout + catalog',
            '+ method_combinations: ship+pickup',
            '+ multi_dest: [{method:"shipping"}]',
            '+ available_methods: beans BOPIS',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'mixed order', fromSide: 'b', toSide: 't', tone: 'slate' }),
          getCfg: link('compass', 'wellKnown', { label: 'profile', fromShift: -10, mid: 0.45, labelAt: 0.65, tone: 'teal' }),
          openChk: link('compass', 'fulExt', { label: 'POST ext', tone: 'blue' }),
          toWh: link('fulExt', 'warehouse', { fromShift: -12, mid: 0.35, labelAt: 0.65, label: 'shipping', tone: 'teal' }),
          toMiss: link('fulExt', 'mission', { label: 'pickup', labelAt: 0.55, tone: 'teal' }),
          skipGuide: link('fulExt', 'guide', { fromShift: 12, mid: 0.35, labelAt: 0.65, label: 'skip digital', style: 'off', tone: 'slate' }),
        },
        [
          { path: ['getCfg'], kind: 'profile', bounce: true, back: 'profile', rate: 0.65 },
          { path: ['ask', 'openChk', 'toMiss'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Destinations',
      chapter: 'technique',
      title: 'Shipping writes postal addresses while pickup passes location IDs',
      body: [
        'Compass now binds destinations onto both methods in <code>PUT /checkout-sessions/{id}</code>. Notice the directional schema asymmetry in <code>fulfillment_method.json</code>.',
        'Under <code>shipping</code>, <code>destinations[]</code> is Platform-writable: Compass writes Maya’s postal address fields and selects its ID. Its <code>type</code> defaults to <code>shipping_address</code> in requests.',
        'Under <code>pickup</code>, <code>destinations[]</code> sets <code>ucp_request: "omit"</code> and is response-only. Compass must never write store objects; it passes <code>selected_destination_id: "loc_mission"</code> from location or catalog discovery.',
      ],
      callout: {
        kind: 'tip',
        text: 'Any Business-scoped store ID from Catalog or <code>dev.ucp.common.location.search</code> works in <code>selected_destination_id</code>, and responses return full <code>business_location</code> details.',
      },
      changes: [
        '+ Destination Router & Destination request rules panel',
        '− /.well-known/ucp, Fulfillment Ext & Fulfillment extension & config panel',
        '~ Ready incomplete → dest_set',
      ],
      metrics: {
        groups: 0,
        shipCents: null,
        etaDays: null,
        ready: 'dest_set',
      },
      scene: scene(
        {
          maya: maya({ sub: '742 Valencia St' }),
          compass: compass({ sub: 'PUT destinations' }),
          destRouter: box(360, 196, 'Destination Router', {
            icon: 'split',
            tone: 'blue',
            sub: 'PUT checkout',
          }),
          warehouse: warehouse({
            sub: '742 Valencia St, SF',
            tags: [tag('shipping_address', 'blue')],
          }),
          mission: mission({
            sub: 'id: "loc_mission"',
            tags: [tag('selected_destination_id', 'teal')],
          }),
          guide: guide({ state: 'dim', sub: 'no destination needed' }),
          destPanel: panel(385, 420, 'Destination request rules', [
            '> shipping: Platform writes addr',
            '  destinations[0] -> 94110 SF',
            '> pickup: ucp_request = "omit"',
            '  send selected_destination_id',
            '# Business echoes business_location',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'addr + café', fromSide: 'b', toSide: 't', tone: 'slate' }),
          putDest: link('compass', 'destRouter', { label: 'PUT update', tone: 'blue' }),
          shipAddr: link('destRouter', 'warehouse', { fromShift: -12, mid: 0.35, labelAt: 0.65, label: 'destinations[]', tone: 'blue' }),
          pickId: link('destRouter', 'mission', { label: 'loc_mission', tone: 'teal' }),
          skipGuide: link('destRouter', 'guide', { fromShift: 12, mid: 0.35, labelAt: 0.65, label: 'unassigned', style: 'off', tone: 'slate' }),
        },
        [
          { path: ['ask', 'putDest', 'shipAddr'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['putDest', 'pickId'], kind: 'query', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Bad address',
      chapter: 'problem',
      title: 'Unreachable destinations fail recoverably without mutating checkout',
      body: [
        'Suppose Maya mistypes her postal code as <code>"00000"</code> on the shipping update, or selects a store whose pickup stock just ran out.',
        'Hearth &amp; Roam revalidates reachability and live eligibility on every update. It must never silently substitute another address or swap pickup stores.',
        'Instead, Hearth &amp; Roam keeps the prior checkout untouched and returns a <code>recoverable</code> <code>address_undeliverable</code> error. Its <code>path</code> targets <code>$.fulfillment.methods[0].destinations[0]</code>, or <code>selected_destination_id</code> for pickup.',
      ],
      callout: {
        kind: 'warn',
        text: 'Rejected updates leave authoritative checkout state unchanged so Compass can fix the exact JSONPath in band.',
      },
      changes: [
        '+ Revalidator & Recoverable rejection contract panel',
        '− Destination Router & Destination request rules panel',
        '~ Ready dest_set → undeliverable',
      ],
      metrics: {
        groups: 0,
        shipCents: null,
        etaDays: null,
        ready: { v: 'undeliverable', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'postal_code: 00000' }),
          compass: compass({ sub: 'recoverable err' }),
          reval: box(370, 196, 'Revalidator', {
            icon: 'shield',
            tone: 'red',
            state: 'hot',
            sub: 'address_undeliverable',
            tags: [tag('recoverable', 'red')],
          }),
          warehouse: warehouse({
            tone: 'red',
            state: 'down',
            sub: '00000 unreachable',
          }),
          mission: mission({ state: 'dim', sub: 'prior state kept' }),
          guide: guide({ state: 'dim', sub: 'prior state kept' }),
          errPanel: panel(385, 420, 'Recoverable rejection contract', [
            '! code: "address_undeliverable"',
            '! severity: "recoverable"',
            '! path: $.fulfillment.methods[0]...',
            '+ Prior checkout stays unchanged',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'typo 00000', fromSide: 'b', toSide: 't', tone: 'slate' }),
          badReq: link('compass', 'reval', { label: 'PUT 00000', tone: 'blue' }),
          failShip: link('reval', 'warehouse', { label: 'unreachable', style: 'fail' }),
          keepMiss: link('reval', 'mission', { label: 'unchanged', style: 'off', tone: 'slate' }),
        },
        [{ path: ['ask', 'badReq', 'failShip'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Groups split',
      chapter: 'solution',
      title: 'Merchant fulfillment groups split physical items by origin',
      body: [
        'Compass fixes the postal code to <code>"94110"</code> and retries. Hearth &amp; Roam partitions physical items into merchant-authored <span class="term">fulfillment group</span>s (<code>groups[]</code>): packages of <code>line_item_ids</code> fulfilled together.',
        'Group 1 (<code>pkg_wh</code>) routes the Kettle from the Warehouse at <code>700</code> cents Standard (<code>5</code> days). Group 2 (<code>loc_grp</code>) assigns coffee beans to Mission Roastery BOPIS at <code>0</code> cents (<code>0</code> days).',
        'Maya’s Digital Brew Guide remains unassigned outside all groups, leaving <code>2</code> groups at <code>700</code> cents and <code>5</code> days ETA.',
      ],
      callout: {
        kind: 'insight',
        text: 'Platforms read merchant-computed <code>groups[]</code> rather than inventing package boundaries on the client.',
      },
      changes: [
        '+ Fulfillment Engine, groups[] (merchant) zone & Merchant groups[] partition panel',
        '− Revalidator & Recoverable rejection contract panel',
        '~ Fulfillment groups 0 → 2',
        '~ Shipping cents unset → 700',
        '~ ETA days unset → 5',
        '~ Ready undeliverable → incomplete',
      ],
      metrics: {
        groups: 2,
        shipCents: 700,
        etaDays: 5,
        ready: 'incomplete',
      },
      scene: scene(
        {
          maya: maya({ sub: '94110 fixed' }),
          compass: compass({ sub: 'reads 2 groups' }),
          engine: box(368, 154, 'Fulfillment Engine', {
            icon: 'split',
            tone: 'orange',
            sub: 'computes groups[]',
          }),
          guide: box(368, 286, 'Digital Brew Guide', {
            icon: 'file',
            tone: 'slate',
            state: 'dim',
            sub: '900¢ · no group',
          }),
          grpZone: zone(670, 166, 246, 288, 'groups[]', {
            tone: 'teal',
            sub: '2 groups',
          }),
          warehouse: box(670, 92, 'Group 1 · pkg_wh', {
            icon: 'truck',
            tone: 'teal',
            sub: 'Kettle · 700¢ · 5d',
            tags: [tag('shipping', 'blue')],
          }),
          mission: box(670, 224, 'Group 2 · loc_grp', {
            icon: 'box',
            tone: 'teal',
            sub: 'Beans · BOPIS · 0¢ · 0d',
            tags: [tag('pickup', 'green')],
          }),
          grpPanel: panel(295, 424, 'Merchant groups[] partition', [
            '+ pkg_wh:  [li_kettle]  700c 5d',
            '+ loc_grp: [li_beans]     0c 0d',
            '# li_guide: digital (no group)',
            '# Business owns line_item_ids',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: '94110 OK', fromSide: 'b', toSide: 't', tone: 'slate' }),
          putOk: link('compass', 'engine', { label: 'PUT 94110', tone: 'blue' }),
          toGrp1: link('engine', 'warehouse', { fromShift: -10, label: 'pkg_wh', tone: 'teal', heads: 'both' }),
          toGrp2: link('engine', 'mission', { fromShift: 10, label: 'loc_grp', tone: 'teal', heads: 'both' }),
          skipDig: link('engine', 'guide', { label: 'digital', fromSide: 'b', toSide: 't', style: 'off', tone: 'slate' }),
        },
        [
          { path: ['ask', 'putOk', 'toGrp1'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
          { path: ['putOk', 'toGrp2'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Pick options',
      chapter: 'technique',
      title: 'Fulfillment options provide precomputed cost, carrier, and timing',
      body: [
        'Each group returns <code>options[]</code> composed of <span class="term">fulfillment option</span>s: renderable delivery choices carrying an <code>id</code>, <code>title</code>, optional <code>description</code>, and <code>totals[]</code>.',
        'Checkout extends each option with <code>carrier</code> plus <code>earliest_fulfillment_time</code> and <code>latest_fulfillment_time</code>. Because titles and totals arrive precomputed, Compass renders cards without carrier logic.',
        'Maya wants the kettle quickly, so Compass sends <code>selected_option_id: "express"</code> (<code>1400</code> cents, <code>2</code> days) on Group 1 and <code>"pickup_today"</code> (<code>0</code> cents) on Group 2.',
      ],
      callout: {
        kind: 'tip',
        text: 'Option <code>title</code> + <code>description</code> + <code>totals[]</code> are sufficient to render any option type generically.',
      },
      changes: [
        '+ Option Selector & Fulfillment option schema panel',
        '− Fulfillment Engine & Merchant groups[] partition panel',
        '~ Shipping cents 700 → 1400',
        '~ ETA days 5 → 2',
        '~ Ready incomplete → options_set',
      ],
      metrics: {
        groups: 2,
        shipCents: 1400,
        etaDays: { v: 2, tone: 'good' },
        ready: 'options_set',
      },
      scene: scene(
        {
          maya: maya({ sub: 'wants Express' }),
          compass: compass({ sub: 'picks options' }),
          optSel: box(368, 154, 'Option Selector', {
            icon: 'filter',
            tone: 'blue',
            sub: 'selected_option_id',
          }),
          guide: box(368, 286, 'Digital Brew Guide', {
            icon: 'file',
            tone: 'slate',
            state: 'dim',
            sub: '900¢ · no group',
          }),
          grpZone: zone(670, 166, 246, 288, 'groups[]', {
            tone: 'teal',
            sub: 'selected',
          }),
          warehouse: box(670, 92, 'Group 1 · pkg_wh', {
            icon: 'truck',
            tone: 'orange',
            sub: 'Express · 1400¢ · 2d',
            tags: [tag('FedEx 2d', 'green')],
          }),
          mission: box(670, 224, 'Group 2 · loc_grp', {
            icon: 'box',
            tone: 'teal',
            sub: 'Pickup today · 0¢ · 0d',
            tags: [tag('pickup_today', 'green')],
          }),
          optPanel: panel(295, 424, 'Fulfillment option schema', [
            '> id: "express" | "standard"',
            '> title + description (generic)',
            '> carrier: "FedEx"',
            '> earliest/latest_fulfillment_time',
            '> totals: [{ type: "total", ... }]',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pick Express', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendOpt: link('compass', 'optSel', { label: 'PUT opt', tone: 'blue' }),
          setG1: link('optSel', 'warehouse', { fromShift: -10, label: 'express', tone: 'orange', heads: 'both' }),
          setG2: link('optSel', 'mission', { fromShift: 10, label: 'pickup_today', tone: 'teal', heads: 'both' }),
        },
        [
          { path: ['ask', 'sendOpt', 'setG1'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
          { path: ['sendOpt', 'setG2'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Multi-group',
      chapter: 'technique',
      title: 'Platform supports_multi_group controls splits within one method',
      body: [
        'Suppose Maya tests shipping both the Kettle (West Warehouse) and Beans (Roastery Hub) under one <code>shipping</code> method instead of BOPIS.',
        'Under <code>platform_fulfillment_config.json</code>, omitting <code>supports_multi_group</code> defaults to <code>false</code>. Hearth &amp; Roam must then collapse both items into a single group (<code>groups.length === 1</code>).',
        'When Compass sets <code>supports_multi_group: true</code> in its Platform Profile, Hearth &amp; Roam splits that method into <code>2</code> shipping groups. Express Kettle (<code>1400</code> cents, <code>2</code> days) plus Standard Beans (<code>500</code> cents, <code>5</code> days) totals <code>1900</code> cents.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>supports_multi_group: false</code> forces single-group consolidation per method; <code>true</code> unlocks per-package shipping options.',
      },
      changes: [
        '+ Platform Config, Group 2 · pkg_beans & supports_multi_group config panel',
        '− Option Selector, Group 2 · loc_grp & Fulfillment option schema panel',
        '~ Shipping cents 1400 → 1900',
        '~ ETA days 2 → 5',
        '~ Ready options_set → multi_group',
      ],
      metrics: {
        groups: 2,
        shipCents: 1900,
        etaDays: 5,
        ready: 'multi_group',
      },
      scene: scene(
        {
          maya: maya({ sub: 'ship both items' }),
          compass: compass({ sub: 'multi-group' }),
          platCfg: box(368, 154, 'Platform Config', {
            icon: 'registry',
            tone: 'teal',
            sub: 'supports_multi_group: true',
            tags: [tag('2 packages in 1 method', 'teal')],
          }),
          guide: box(368, 286, 'Digital Brew Guide', {
            icon: 'file',
            tone: 'slate',
            state: 'dim',
            sub: '900¢ · no group',
          }),
          grpZone: zone(670, 166, 246, 288, 'shipping', {
            tone: 'blue',
            sub: '2 groups',
          }),
          warehouse: box(670, 92, 'Group 1 · pkg_wh', {
            icon: 'truck',
            tone: 'orange',
            sub: 'Kettle · 1400¢ · 2d',
            tags: [tag('Express', 'blue')],
          }),
          roasteryHub: box(670, 224, 'Group 2 · pkg_beans', {
            icon: 'truck',
            tone: 'teal',
            sub: 'Beans · 500¢ · 5d',
            tags: [tag('Standard', 'teal')],
          }),
          cfgPanel: panel(295, 424, 'supports_multi_group config', [
            '> false (default): 1 group/method',
            '> true: multi-package splits OK',
            '+ pkg_wh:    1400c (2d)',
            '+ pkg_beans:  500c (5d) -> 1900c',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'ship all', fromSide: 'b', toSide: 't', tone: 'slate' }),
          readCfg: link('compass', 'platCfg', { label: 'profile', tone: 'teal' }),
          split1: link('platCfg', 'warehouse', { fromShift: -10, label: 'pkg 1', tone: 'orange', heads: 'both' }),
          split2: link('platCfg', 'roasteryHub', { fromShift: 10, label: 'pkg 2', tone: 'teal', heads: 'both' }),
        },
        [
          { path: ['ask', 'readCfg'], kind: 'profile', rate: 0.7 },
          { path: ['readCfg', 'split1'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['readCfg', 'split2'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Multi-dest',
      chapter: 'technique',
      title: 'Multi-destination splits and edits recompute totals to ready',
      body: [
        'Maya finalizes her cart: Kettle Standard to her home (<code>700</code> cents, <code>5</code> days) and Beans via Mission BOPIS (<code>0</code> cents). She also adds gift beans shipped to Alex (<code>500</code> cents, <code>3</code> days).',
        'Hearth &amp; Roam enables this via <code>multi_destination</code> (two <code>shipping</code> methods to distinct addresses) and <code>method_combinations</code> (mixing <code>shipping</code> and <code>pickup</code>).',
        'Because items and destinations changed, Hearth &amp; Roam recomputes all <code>3</code> groups, options, taxes, and <code>totals[]</code> (<code>1200</code> cents shipping) and sets <code>status</code> to <code>ready_for_complete</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Adding a second shipping address creates a second <code>shipping</code> method entry, keeping each method bound to its own destination.',
      },
      changes: [
        '+ Recalculator, Group 2 · loc_grp, Group 3 · pkg_alex & Multi-destination recalculation panel',
        '− Platform Config, Group 2 · pkg_beans & supports_multi_group config panel',
        '~ Fulfillment groups 2 → 3',
        '~ Shipping cents 1900 → 1200',
        '~ Ready multi_group → ready_for_complete',
      ],
      metrics: {
        groups: 3,
        shipCents: 1200,
        etaDays: 5,
        ready: { v: 'ready_for_complete', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'home + BOPIS + Alex' }),
          compass: compass({ sub: '3 methods' }),
          recalc: box(368, 154, 'Recalculator', {
            icon: 'merge',
            tone: 'orange',
            sub: 'recomputes groups + tax',
          }),
          guide: box(368, 286, 'Digital Brew Guide', {
            icon: 'file',
            tone: 'slate',
            state: 'dim',
            sub: '900¢ · no group',
          }),
          grpZone: zone(670, 186, 246, 344, '3 groups', {
            tone: 'teal',
            sub: 'ready_for_complete',
          }),
          warehouse: box(670, 82, 'Group 1 · pkg_wh', {
            icon: 'truck',
            tone: 'blue',
            sub: 'Maya · 700¢ · 5d',
          }),
          mission: box(670, 186, 'Group 2 · loc_grp', {
            icon: 'box',
            tone: 'teal',
            sub: 'BOPIS · 0¢ · 0d',
          }),
          alex: box(670, 290, 'Group 3 · pkg_alex', {
            icon: 'truck',
            tone: 'orange',
            sub: 'Alex · 500¢ · 3d',
          }),
          recalcPanel: panel(295, 424, 'Multi-destination recalculation', [
            '+ m1: ship Maya  700c (5d)',
            '+ m2: BOPIS café   0c (0d)',
            '+ m3: ship Alex  500c (3d)',
            '+ totals[] + tax -> 1200c ship',
            '+ status: "ready_for_complete"',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'add gift bag', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendUpd: link('compass', 'recalc', { label: 'PUT 4', tone: 'blue' }),
          toM1: link('recalc', 'warehouse', { fromShift: -14, mid: 0.22, labelAt: 0.65, label: '700¢', tone: 'blue', heads: 'both' }),
          toM2: link('recalc', 'mission', { mid: 0.84, labelAt: 0.56, label: '0¢ BOPIS', tone: 'teal', heads: 'both' }),
          toM3: link('recalc', 'alex', { fromShift: 14, mid: 0.22, labelAt: 0.65, label: '500¢', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['ask', 'sendUpd', 'toM1'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
          { path: ['sendUpd', 'toM2'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
          { path: ['sendUpd', 'toM3'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'No caching',
      chapter: 'tradeoff',
      title: 'Server-side grouping forbids caching quotes across cart edits',
      body: [
        'Merchant-computed <code>groups[]</code> keep carrier rates and splits authoritative, but force live server work on every mutation.',
        'Platforms must never cache shipping quotes or option IDs across cart, quantity, or destination edits. Any change invalidates prior <code>groups[]</code>, rates, and taxes.',
        'Complex splits also test client UX. When Compass lacks <code>supports_multi_group</code> or custom selectors, it hands Maya to <code>continue_url</code> (or delegates address UI over Embedded Protocol).',
      ],
      callout: {
        kind: 'warn',
        text: 'Never reuse cached shipping quotes after line-item or destination edits: only the Business can recompute authoritative groups and taxes.',
      },
      changes: [
        '+ Quote Cache Trap, continue_url Fallback & Fulfillment tradeoffs & fallbacks panel',
        '− Recalculator & Multi-destination recalculation panel',
        '~ Ready ready_for_complete → continue_url',
      ],
      metrics: {
        groups: 3,
        shipCents: 1200,
        etaDays: 5,
        ready: { v: 'continue_url', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'edits qty or addr' }),
          compass: compass({ sub: 'no cached quotes' }),
          cacheTrap: box(368, 128, 'Quote Cache Trap', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'stale group / option IDs',
          }),
          fallback: box(368, 266, 'continue_url Fallback', {
            icon: 'connector',
            tone: 'amber',
            sub: 'or EP fulfillment.address_change',
            tags: [tag('graceful handoff', 'amber')],
          }),
          guide: box(104, 344, 'Digital Brew Guide', {
            icon: 'file',
            tone: 'slate',
            state: 'dim',
            sub: '900¢ · no group',
          }),
          grpZone: zone(670, 186, 246, 344, '3 groups', {
            tone: 'orange',
            sub: 'live recalc',
          }),
          warehouse: box(670, 82, 'Group 1 · pkg_wh', {
            icon: 'truck',
            tone: 'blue',
            sub: 'Maya · 700¢ · 5d',
          }),
          mission: box(670, 186, 'Group 2 · loc_grp', {
            icon: 'box',
            tone: 'teal',
            sub: 'BOPIS · 0¢ · 0d',
          }),
          alex: box(670, 290, 'Group 3 · pkg_alex', {
            icon: 'truck',
            tone: 'orange',
            sub: 'Alex · 500¢ · 3d',
          }),
          tradePanel: panel(365, 430, 'Fulfillment tradeoffs & fallbacks', [
            '! Never cache quotes across edits',
            '! Server recomputes groups + tax',
            '+ False multi_group -> 1 group',
            '+ Complex split -> continue_url',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'edit cart', fromSide: 'b', toSide: 't', tone: 'slate' }),
          tryCache: link('compass', 'cacheTrap', { fromShift: -10, label: 'stale', style: 'fail' }),
          staleHit: link('cacheTrap', 'warehouse', { label: 'invalidated', style: 'fail' }),
          useEsc: link('compass', 'fallback', { fromShift: 10, label: 'handoff', tone: 'amber' }),
          escToGrp: link('fallback', 'mission', { label: 'live UI', style: 'dashed', tone: 'amber', heads: 'both' }),
        },
        [
          { path: ['tryCache', 'staleHit'], kind: 'fail', rate: 0.8 },
          { path: ['ask', 'useEsc', 'escToGrp'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: shipping, BOPIS, fulfillment groups, and multi-destination',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Optional extension:</b> Pure digital orders omit <code>fulfillment</code>; physical goods negotiate <code>dev.ucp.shopping.fulfillment</code> across checkout and catalog.</li>'
          + '<li><b>Methods &amp; destinations:</b> Platforms write postal addresses under <code>shipping</code> <code>destinations[]</code>, while <code>pickup</code> passes store IDs via <code>selected_destination_id</code>.</li>'
          + '<li><b>Recoverable rejections:</b> Invalid destinations keep prior checkout untouched and return <code>recoverable</code> messages like <code>address_undeliverable</code> without silent swaps.</li>'
          + '<li><b>Groups &amp; options:</b> Businesses partition physical items into <code>groups[]</code> with precomputed, renderable <code>options[]</code> carrying title, timing, carrier, and totals.</li>'
          + '<li><b>Split config &amp; cost:</b> <code>supports_multi_group</code> gates per-method splits, <code>multi_destination</code> allows multiple addresses, and edits forbid cached quotes.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Discounts, Loyalty &amp; Buyer Consent</b>. Layering promo codes, member points, and privacy consent onto cart and checkout.',
      },
      changes: [
        '+ Fulfillment Hub & v2026-08-25 fulfillment checklist panel',
        '− Quote Cache Trap, continue_url Fallback & Fulfillment tradeoffs & fallbacks panel',
        '~ Ready continue_url → ready_for_complete',
      ],
      metrics: {
        groups: 3,
        shipCents: 1200,
        etaDays: { v: 5, tone: 'good' },
        ready: { v: 'ready_for_complete', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: '4-item order' }),
          compass: compass({ sub: 'generic UI' }),
          hub: box(368, 176, 'Fulfillment Hub', {
            icon: 'merge',
            tone: 'teal',
            sub: 'methods -> groups -> options',
            tags: [tag('v2026-08-25', 'teal')],
          }),
          guide: box(368, 300, 'Digital Brew Guide', {
            icon: 'file',
            tone: 'slate',
            state: 'dim',
            sub: '900¢ · unassigned',
          }),
          grpZone: zone(670, 186, 246, 344, '3 groups', {
            tone: 'teal',
            sub: '1200¢ ready',
          }),
          warehouse: box(670, 82, 'Group 1 · pkg_wh', {
            icon: 'truck',
            tone: 'blue',
            sub: 'Maya · 700¢ · 5d',
          }),
          mission: box(670, 186, 'Group 2 · loc_grp', {
            icon: 'box',
            tone: 'teal',
            sub: 'BOPIS · 0¢ · 0d',
          }),
          alex: box(670, 290, 'Group 3 · pkg_alex', {
            icon: 'truck',
            tone: 'orange',
            sub: 'Alex · 500¢ · 3d',
          }),
          recapPanel: panel(295, 424, 'v2026-08-25 fulfillment checklist', [
            '+ digital skips fulfillment',
            '+ shipping addr vs pickup ID',
            '+ recoverable address errors',
            '+ groups[] + generic options[]',
            '+ live recalc (no cached quotes)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'place order', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toHub: link('compass', 'hub', { label: 'PUT', tone: 'blue' }),
          h1: link('hub', 'warehouse', { fromShift: -14, mid: 0.22, labelAt: 0.65, label: 'ship 1', tone: 'blue', heads: 'both' }),
          h2: link('hub', 'mission', { mid: 0.84, labelAt: 0.56, label: 'BOPIS', tone: 'teal', heads: 'both' }),
          h3: link('hub', 'alex', { fromShift: 14, mid: 0.22, labelAt: 0.65, label: 'ship 2', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['ask', 'toHub', 'h1'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
          { path: ['toHub', 'h2'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
          { path: ['toHub', 'h3'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
        ],
      ),
    },
  ],
};
