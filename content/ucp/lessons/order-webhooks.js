import { box, log, zone, panel, link, tag, mark, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// plus Order ord_91 ledger, fulfillment events, adjustments, and RFC 9421 webhook verifier.
const maya = (o = {}) =>
  box(92, 84, 'Maya', { icon: 'user', tone: 'slate', sub: 'ord_91 · 8300¢', ...o });

const compass = (o = {}) =>
  box(92, 214, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const hearth = (o = {}) =>
  box(706, 214, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

const wellKnown = (o = {}) =>
  box(706, 84, '/.well-known/ucp', { icon: 'file', tone: 'teal', sub: 'keys[] · JWK', ...o });

export default {
  id: 'order-webhooks',
  title: 'Orders, Signed Webhooks & Adjustments',
  summary: 'Post-purchase order lifecycles with immutable lines, fulfillment events, adjustments, and signed webhooks.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'lines', label: 'Order lines' },
    { key: 'events', label: 'Fulfillment events' },
    { key: 'refundCents', label: 'Refunded cents', unit: '¢' },
    { key: 'verified', label: 'Webhook verified' },
  ],
  legend: ['ucp', 'hook', 'sig', 'fail'],
  goals: [
    { text: 'How checkout chk_91 completes into the order capability on ord_91', step: 1 },
    { text: 'How immutable OrderLineItem tracks quantities and derives status', step: 3 },
    { text: 'How expectations and append-only fulfillment events track partial deliveries', step: 5 },
    { text: 'How append-only adjustments move money explicitly without editing history', step: 6 },
    { text: 'How RFC 9421 signed webhooks verify sender authenticity and body integrity', step: 8 },
    { text: 'Why full-snapshot webhooks trade payload size for simple idempotency', step: 10 },
  ],
  quiz: [
    {
      q: 'Maya’s <code>li_beans</code> line in <code>ord_91</code> starts with <code>quantity: { original: 250, total: 250, fulfilled: 0 }</code> (<code>unit: "KGM"</code>, <code>scale: 3</code>). Hearth &amp; Roam ships <code>240</code> g (<code>evt_2</code>), then appends <code>adj_1</code> (<code>type: "price_adjustment"</code>, <code>quantity: -10</code>, <code>totals: -72</code>). What is <code>li_beans.status</code> after each step?',
      options: [
        'It becomes removed after evt_2 because 240 is off-increment, then partial after adj_1',
        'It stays processing after evt_2 until all 250 g ship, then switches to removed after adj_1',
        'It becomes partial after evt_2 (240 < 250), then fulfilled after adj_1 (240 == 240)',
        'It becomes fulfilled immediately after evt_2 because ordering increment is 50 steps',
      ],
      answer: 2,
      why: 'After <code>evt_2</code>, <code>fulfilled</code> (<code>240</code>) is above <code>0</code> and below <code>total</code> (<code>250</code>), so status derives as <code>partial</code>. Once <code>adj_1</code> shifts <code>total</code> by <code>-10</code> to <code>240</code>, <code>fulfilled == total</code> holds in <code>scale: 3</code> steps and status becomes <code>fulfilled</code>.',
    },
    {
      q: 'Maya cancels a seasonal mug add-on (<code>li_mug</code>, <code>total: 1 → 0</code>) before shipping, and later receives a <code>500</code>-cent refund for a scuffed kettle lid (<code>li_kettle</code>). How does Hearth &amp; Roam represent both in <code>ord_91</code>?',
      options: [
        'Keep li_mug in line_items[] with status: "removed" and append typed entries in adjustments[]',
        'Delete li_mug from line_items[] and subtract 500 cents from li_kettle.item.price in place',
        'Move li_mug into fulfillment.events[] as canceled and leave adjustments[] empty for refunds',
        'Keep li_mug as processing forever and open a negative checkout session for the 500-cent refund',
      ],
      answer: 0,
      why: 'Orders must retain every line item that ever existed (<code>status: "removed"</code> when <code>total == 0</code>), and refunds or price corrections are recorded as append-only entries in <code>adjustments[]</code> rather than mutating paid item prices in place.',
    },
    {
      q: 'An attacker registers <code>https://evil.example/.well-known/ucp</code> with a real Ed25519 key in <code>keys[]</code> and signs a valid RFC 9421 webhook (<code>Content-Digest</code>, <code>Signature-Input</code>, <code>Signature</code>, <code>UCP-Agent</code>) claiming <code>ord_91</code> was canceled. Compass verifies the signature. Why must Compass reject it?',
      options: [
        'Order webhooks only accept ES256 keys, so Ed25519 signatures fail with algorithm_unsupported',
        'Any cancellation webhook requires a second Signature header countersigned by Maya’s wallet',
        'Order event webhooks must arrive via MCP get_order polling rather than HTTP POST pushes',
        'Signature verification proves evil.example signed the bytes, not that it owns ord_91',
      ],
      answer: 3,
      why: 'Signature verification proves authenticity against the <code>UCP-Agent</code> profile, not order ownership. Compass must also check authorization and reject any webhook whose signer profile does not match the Business that originated <code>ord_91</code>.',
    },
    {
      q: 'Network retries deliver the <code>evt_3</code> (<code>delivered</code>) webhook for <code>ord_91</code> to Compass twice, and Compass missed <code>evt_2</code> while offline. Why does UCP recover cleanly?',
      options: [
        'Each webhook sends incremental field diffs, so Compass replays missing diffs using Idempotency-Key',
        'Each webhook pushes a full order snapshot with Webhook-Id and Webhook-Timestamp, backed by GET /orders/{id}',
        'Compass caches the first webhook forever and ignores any later Webhook-Timestamp updates',
        'Hearth &amp; Roam pauses carrier delivery until Compass acknowledges every prior event synchronously',
      ],
      answer: 1,
      why: 'Order webhooks carry the full current-state snapshot on every push plus <code>Webhook-Id</code> and <code>Webhook-Timestamp</code>. Applying a verified snapshot is idempotent on retries, and <code>GET /orders/{id}</code> (or <code>get_order</code>) reconciles missed events.',
    },
  ],
  steps: [
    {
      short: 'Order ord_91',
      chapter: 'setup',
      title: 'Checkout chk_91 completes into Order ord_91',
      body: [
        'Maya’s checkout <code>chk_91</code> completes for <code>1</code> Pour-Over Kettle (<code>6500</code> cents) and <code>250 g</code> coffee (<code>1800</code> cents), totaling <code>8300</code> cents. Hearth &amp; Roam issues Order <code>ord_91</code>.',
        'Post-purchase workflows move to the <span class="term">order capability</span> (<code>dev.ucp.shopping.order</code>): UCP’s read-and-event contract tracking confirmed purchases, delivery progress, and post-order money movements.',
        'Order <code>ord_91</code> links <code>checkout_id: "chk_91"</code> and <code>permalink_url</code>. Compass polls <code>GET /orders/{id}</code> (MCP <code>get_order</code>) and advertises <code>config.webhook_url</code> for push updates.',
      ],
      callout: {
        kind: 'insight',
        text: 'The Business owns order truth: Platforms fetch <code>GET /orders/{id}</code> or link buyers to <code>permalink_url</code> instead of mutating order records.',
      },
      metrics: { lines: 2, events: 0, refundCents: 0, verified: 'pending' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'webhook_url set' }),
          ordNode: box(398, 214, 'Order ord_91', {
            icon: 'layers',
            tone: 'orange',
            sub: 'dev.ucp.shopping.order',
            tags: [tag('2 lines · 8300¢', 'orange'), tag('GET | webhook_url', 'teal')],
          }),
          hearth: hearth(),
          setupPanel: panel(400, 404, 'dev.ucp.shopping.order (ord_91)', [
            '+ id: "ord_91" (chk_91)',
            '+ kettle: 1 (6500c) | beans: 250g',
            '+ GET /orders/{id} & get_order',
            '+ config.webhook_url registered',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'ord_91 receipt', fromSide: 'b', toSide: 't', tone: 'slate' }),
          getOrd: link('compass', 'ordNode', { label: 'GET ord_91', tone: 'blue', heads: 'both' }),
          bizOrd: link('ordNode', 'hearth', { label: 'chk_91 → ord_91', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'getOrd', 'bizOrd'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Line drift',
      chapter: 'problem',
      title: 'Mutating line_items in place breaks audit trails and split picks',
      body: [
        'Suppose Hearth &amp; Roam treats <code>ord_91</code> like a mutable cart and edits <code>line_items[]</code> in place after payment.',
        'When the warehouse drops a canceled add-on or overwrites coffee from <code>250 g</code> to <code>240 g</code>, <code>Order lines</code> drops from <code>2</code> to <code>1</code>. Paid <code>8300</code>-cent history disappears.',
        'Reconciliation against <code>chk_91</code> and ClearSettle’s capture breaks immediately. Worse, one scalar quantity cannot track split packages or partial picks.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never delete order rows or overwrite paid totals in place: accounting audits need every original line plus explicit post-order records.',
      },
      changes: [
        '+ Mutable Drift box & Post-purchase mutation pitfalls panel',
        '− Order ord_91 & dev.ucp.shopping.order (ord_91) panel',
        '~ Order lines 2 → 1',
      ],
      metrics: { lines: { v: 1, tone: 'bad' }, events: 0, refundCents: 0, verified: 'pending' },
      scene: scene(
        {
          maya: maya({ sub: 'expects 2 lines' }),
          compass: compass({ sub: 'sees drift' }),
          driftBox: box(398, 214, 'Mutable Drift', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'overwrites / deletes rows',
            tags: [tag('chk_91 mismatch', 'red')],
          }),
          hearth: hearth({ sub: 'audit trail broken', tone: 'red', state: 'down' }),
          driftPanel: panel(400, 404, 'Post-purchase mutation pitfalls', [
            '! Deleted row hides order history',
            '! Overwritten qty breaks chk_91',
            '! 8300c capture no longer matches',
            '! Scalar qty breaks split boxes',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'checks order', fromSide: 'b', toSide: 't', tone: 'slate' }),
          badGet: link('compass', 'driftBox', { label: 'GET drifted', tone: 'blue' }),
          badMut: link('driftBox', 'hearth', { label: 'row wiped', style: 'fail' }),
        },
        [
          { path: ['ask', 'badGet'], kind: 'ucp', rate: 0.7 },
          { path: ['badMut'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'OrderLineItem',
      chapter: 'solution',
      title: 'Immutable OrderLineItem tracks quantities and derives status',
      body: [
        'Hearth &amp; Roam fixes drift by keeping every line item that ever existed on <code>ord_91</code> (<code>2</code> lines) as an <code>OrderLineItem</code>.',
        'Each item inherits <code>item.quantity_unit</code> and splits <code>quantity</code> into integer step counts: <code>original</code> (from <code>chk_91</code>), active <code>total</code>, and <code>fulfilled</code> (<code>0</code> at placement).',
        'Server-derived <code>status</code> follows four enum states: <code>removed</code> if <code>total == 0</code>, <code>fulfilled</code> if <code>fulfilled == total</code>, <code>partial</code> if <code>fulfilled &gt; 0</code>, else <code>processing</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Even if Maya cancels an item before shipment, keep it in <code>line_items[]</code> with <code>quantity.total: 0</code> and <code>status: "removed"</code>.',
      },
      changes: [
        '+ OrderLineItem Ledger box & OrderLineItem status rule panel',
        '− Mutable Drift & Post-purchase mutation pitfalls panel',
        '~ Order lines 1 → 2',
      ],
      metrics: { lines: 2, events: 0, refundCents: 0, verified: 'pending' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'reads status' }),
          liLedger: box(398, 214, 'OrderLineItem Ledger', {
            icon: 'table',
            tone: 'orange',
            sub: 'original · total',
            tags: [tag('2 lines kept', 'green'), tag('processing', 'teal')],
          }),
          hearth: hearth({ sub: 'derives status' }),
          liPanel: panel(400, 404, 'OrderLineItem status rule', [
            '> total == 0         -> "removed"',
            '> fulfilled == total -> "fulfilled"',
            '> fulfilled > 0      -> "partial"',
            '> else               -> "processing"',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'views status', fromSide: 'b', toSide: 't', tone: 'slate' }),
          readLi: link('compass', 'liLedger', { label: 'GET ord_91', tone: 'blue', heads: 'both' }),
          bizLi: link('liLedger', 'hearth', { label: '2 lines kept', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'readLi', 'bizLi'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Expectations',
      chapter: 'technique',
      title: 'Expectations express buyer-facing delivery promises',
      body: [
        'Before boxes ship, <code>ord_91</code> separates promises from carrier records. Inside <code>fulfillment</code>, <code>expectations[]</code> groups items into buyer-facing packages.',
        'Each <code>Expectation</code> carries <code>line_items[]</code> (<code>id</code>, integer <code>quantity</code>), <code>method_type</code> (<code>shipping</code>, <code>pickup</code>, <code>digital</code>), <code>destination</code>, <code>description</code>, and <code>fulfillable_on</code> (<code>"now"</code> or ISO 8601 date).',
        'Hearth &amp; Roam emits <code>exp_kettle</code> (<code>1</code> kettle, ships now) and <code>exp_beans</code> (<code>250</code> steps, roasts tomorrow). Expectations can split or merge cleanly post-order.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>expectations[]</code> answer “what is coming when?” for Maya, independent of the immutable shipment records written later.',
      },
      changes: [
        '+ fulfillment.expectations[] zone, exp_kettle, exp_beans & Expectation fields panel',
        '− OrderLineItem Ledger & OrderLineItem status rule panel',
      ],
      metrics: { lines: 2, events: 0, refundCents: 0, verified: 'pending' },
      scene: scene(
        {
          maya: maya({ sub: '2 promised boxes' }),
          compass: compass({ sub: 'shows ETAs' }),
          expZone: zone(400, 178, 270, 212, 'fulfillment.expectations[]', {
            tone: 'teal',
            sub: 'promises',
          }),
          expKettle: box(400, 132, 'exp_kettle', {
            icon: 'truck',
            tone: 'teal',
            sub: 'qty: 1 · now',
          }),
          expBeans: box(400, 230, 'exp_beans', {
            icon: 'box',
            tone: 'blue',
            sub: 'qty: 250 · tomorrow',
          }),
          hearth: hearth({ sub: 'sets promises' }),
          expPanel: panel(400, 404, 'Expectation fields', [
            '+ line_items: [{ id, quantity }]',
            '+ method_type: "shipping"',
            '+ destination: postal_address',
            '+ fulfillable_on: "now" | ISO date',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'ETA check', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toE1: link('compass', 'expKettle', { fromShift: -10, mid: 0.35, label: 'exp_1', tone: 'teal', heads: 'both' }),
          toE2: link('compass', 'expBeans', { fromShift: 10, mid: 0.35, label: 'exp_2', tone: 'blue', heads: 'both' }),
          e1H: link('expKettle', 'hearth', { toShift: -10, mid: 0.65, label: 'promise 1', tone: 'orange', heads: 'both' }),
          e2H: link('expBeans', 'hearth', { toShift: 10, mid: 0.65, label: 'promise 2', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['toE1', 'e1H'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
          { path: ['toE2', 'e2H'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Events log',
      chapter: 'technique',
      title: 'Append-only fulfillment.events[] record partial picks and split deliveries',
      body: [
        'Physical shipping appends to <code>fulfillment.events[]</code>. A <span class="term">fulfillment event</span> is an append-only record of a real shipment with <code>occurred_at</code>, open <code>type</code> (<code>shipped</code>, <code>delivered</code>), <code>line_items[]</code>, and tracking.',
        'First, Hearth &amp; Roam appends <code>evt_1</code> shipping <code>1</code> Pour-Over Kettle via FedEx. Because <code>fulfilled == total</code> (<code>1 == 1</code>), status becomes <code>fulfilled</code>.',
        'Next, the roaster picks <code>240</code> of <code>250</code> g coffee (<code>evt_2</code>). Ordering <code>increment: 50</code> binds checkout only; Business records follow <code>scale</code> (<code>1 g</code>), leaving coffee <code>partial</code>.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>tracking_number</code> and <code>tracking_url</code> are required on fulfillment events whenever <code>type != "processing"</code>.',
      },
      changes: [
        '+ events[] log (evt_1, evt_2), li_kettle, li_beans & Split pick & shipment events panel',
        '− fulfillment.expectations[] zone, exp_kettle, exp_beans & Expectation fields panel',
        '~ Fulfillment events 0 → 2',
      ],
      metrics: { lines: 2, events: 2, refundCents: 0, verified: 'pending' },
      scene: scene(
        {
          maya: maya({ sub: 'tracks FedEx' }),
          compass: compass({ sub: '2 events logged' }),
          eventsLog: log(400, 108, 'events[]', {
            slots: 4,
            to: 2,
            keys: ['K1', 'B2'],
            cells: { 0: 'hot', 1: 'hot' },
            marks: [mark(0, 'evt_1', 'green'), mark(1, 'evt_2', 'amber')],
            tone: 'teal',
          }),
          kettleState: box(308, 252, 'li_kettle', {
            icon: 'truck',
            tone: 'green',
            sub: '1 / 1',
            tags: [tag('fulfilled', 'green')],
          }),
          beansState: box(492, 252, 'li_beans', {
            icon: 'box',
            tone: 'amber',
            sub: '240 / 250',
            tags: [tag('partial', 'amber')],
          }),
          hearth: hearth({ sub: 'appends events[]' }),
          evtPanel: panel(400, 404, 'Split pick & shipment events', [
            '+ evt_1: kettle 1/1 -> fulfilled',
            '+ evt_2: beans 240/250 -> partial',
            '+ off-increment 240g valid (scale 3)',
            '# tracking_url req if != processing',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'track parcel', fromSide: 'b', toSide: 't', tone: 'slate' }),
          readEv: link('eventsLog', 'compass', { label: 'reads log', fromSide: 'l', toSide: 'r', tone: 'blue' }),
          bizEv: link('hearth', 'eventsLog', { label: 'append evt', fromSide: 'l', toSide: 'r', tone: 'teal' }),
          evK: link('eventsLog', 'kettleState', { fromCell: 0, toSide: 't', label: '1/1', tone: 'green' }),
          evB: link('eventsLog', 'beansState', { fromCell: 1, toSide: 't', label: '240/250', tone: 'amber' }),
        },
        [
          { path: ['bizEv', 'readEv'], kind: 'hook', rate: 0.8 },
          { path: ['evK'], kind: 'ucp', rate: 0.7 },
          { path: ['evB'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Adjustments',
      chapter: 'technique',
      title: 'Append-only adjustments[] move money explicitly without editing history',
      body: [
        'Hearth &amp; Roam settles the unshipped <code>10 g</code> coffee and credits a scuffed kettle lid without editing past totals. It appends an <span class="term">adjustment</span> to <code>adjustments[]</code>: a post-order ledger entry for money or order edits.',
        'Entry <code>adj_1</code> (<code>price_adjustment</code>, <code>status: "completed"</code>) records signed <code>quantity: -10</code> and <code>-72</code> cents on <code>li_beans</code>. Active <code>total</code> becomes <code>240</code>, so coffee flips to <code>fulfilled</code>.',
        'Entry <code>adj_2</code> (<code>refund</code>, <code>-500</code> cents) credits the kettle without altering quantity. Together, <code>72 + 500 = 572</code> cents move explicitly.',
      ],
      callout: {
        kind: 'insight',
        text: 'Businesses SHOULD append new entries to <code>adjustments[]</code>, though systems without history MAY update an entry’s <code>status</code> from <code>pending</code> to <code>completed</code>.',
      },
      changes: [
        '+ adj[] log (adj_1, adj_2) & Append-only adjustments[] ledger panel',
        '− li_kettle, li_beans & Split pick & shipment events panel',
        '~ Refunded cents 0 → 572',
      ],
      metrics: { lines: 2, events: 2, refundCents: 572, verified: 'pending' },
      scene: scene(
        {
          maya: maya({ sub: '572¢ credited' }),
          compass: compass({ sub: 'reads ledger' }),
          eventsLog: log(400, 108, 'events[]', {
            slots: 4,
            to: 2,
            keys: ['K1', 'B2'],
            marks: [mark(0, 'evt_1', 'green'), mark(1, 'evt_2', 'teal')],
            tone: 'teal',
          }),
          adjLog: log(400, 236, 'adj[]', {
            slots: 4,
            to: 2,
            keys: ['A1', 'A2'],
            cells: { 0: 'hot', 1: 'hot' },
            marks: [mark(0, 'adj_1 -72c', 'amber'), mark(1, 'adj_2 -500c', 'green', 'bottom')],
            tone: 'violet',
          }),
          hearth: hearth({ sub: 'appends ledger' }),
          adjPanel: panel(400, 404, 'Append-only adjustments[] ledger', [
            '+ adj_1: price_adj -10g -> -72c',
            '+ li_beans total: 250->240 (fulfilled)',
            '+ adj_2: refund kettle  -> -500c',
            '+ 72 + 500 = 572c explicit credit',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'sees 572¢ credit', fromSide: 'b', toSide: 't', tone: 'slate' }),
          readEv: link('eventsLog', 'compass', { label: 'events', fromSide: 'l', toSide: 'r', toShift: -10, mid: 0.65, tone: 'teal' }),
          readAdj: link('adjLog', 'compass', { label: 'adj[]', fromSide: 'l', toSide: 'r', toShift: 10, mid: 0.65, tone: 'violet' }),
          bizEv: link('hearth', 'eventsLog', { label: '240g picked', fromSide: 'l', toSide: 'r', fromShift: -10, mid: 0.35, tone: 'teal' }),
          bizAdj: link('hearth', 'adjLog', { label: 'append adj', fromSide: 'l', toSide: 'r', fromShift: 10, mid: 0.35, tone: 'violet' }),
        },
        [
          { path: ['bizAdj', 'readAdj'], kind: 'hook', rate: 0.8 },
          { path: ['bizEv', 'readEv'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Spoof & dup',
      chapter: 'problem',
      title: 'Unsigned webhooks let attackers spoof refunds and retries double-apply',
      body: [
        'Because Compass exposes a public <code>webhook_url</code>, anyone on the internet can <code>POST</code> JSON to it unless Compass authenticates every push.',
        'An attacker posts a forged webhook claiming <code>ord_91</code> was canceled with an <code>8300</code>-cent refund. Without verification, Compass warns Maya falsely and shows <code>spoof!</code>.',
        'At the same time, a transient timeout causes Hearth &amp; Roam to deliver the same webhook twice. Incremental event handlers that lack deduplication apply state changes twice.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never trust unauthenticated webhook bodies or apply incremental deltas blindly: push endpoints are public HTTP targets.',
      },
      changes: [
        '+ Attacker box, Unverified Endpoint & Spoofed & duplicate webhook risks panel',
        '− Maya, events[], adj[] & Append-only adjustments[] ledger panel',
        '~ Refunded cents 572 → 8300',
        '~ Webhook verified pending → spoof!',
      ],
      metrics: { lines: 2, events: 2, refundCents: { v: 8300, tone: 'bad' }, verified: { v: 'spoof!', tone: 'bad' } },
      scene: scene(
        {
          attacker: box(92, 84, 'Attacker', { icon: 'alert', tone: 'red', state: 'hot', sub: 'forged POST JSON' }),
          compass: compass({ sub: 'accepts unsigned' }),
          hookEndpoint: box(414, 214, 'Unverified Endpoint', {
            icon: 'bell',
            tone: 'red',
            state: 'hot',
            sub: 'no sig · no dedup',
            tags: [tag('spoofed 8300¢', 'red'), tag('duplicate x2', 'red')],
          }),
          hearth: hearth({ sub: 'retries x2' }),
          spoofPanel: panel(400, 404, 'Spoofed & duplicate webhook risks', [
            '! Attacker POSTs fake cancel/refund',
            '! Compass shows 8300c refund spoof',
            '! Timeout triggers retry x2',
            '! Delta handler double-counts',
          ]),
        },
        {
          forged: link('attacker', 'hookEndpoint', { label: 'fake cancel', fromSide: 'r', toSide: 'l', toShift: -12, mid: 0.4, style: 'fail' }),
          dupRetry: link('hearth', 'hookEndpoint', { label: 'retry x2', fromSide: 'l', toSide: 'r', tone: 'pink' }),
          badAccept: link('hookEndpoint', 'compass', { label: 'spoofed!', fromSide: 'l', toSide: 'r', toShift: 12, style: 'fail' }),
        },
        [
          { path: ['forged', 'badAccept'], kind: 'fail', rate: 0.9 },
          { path: ['dupRetry'], kind: 'hook', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'RFC 9421 sig',
      chapter: 'solution',
      title: 'RFC 9421 signed webhooks prove sender authenticity and body integrity',
      body: [
        'Hearth &amp; Roam stops spoofing by sending each update as a <span class="term">signed webhook</span>: an outbound HTTP <code>POST</code> signed under RFC 9421 HTTP Message Signatures. Each signature binds the sender’s profile and raw body bytes.',
        'Outbound headers carry <code>UCP-Agent</code> (with Hearth &amp; Roam’s <code>/.well-known/ucp</code> URL) and RFC 9530 <code>Content-Digest</code> (raw-body SHA-256). They also include <code>Signature-Input</code> (naming <code>keyid</code>), <code>Signature</code>, <code>Webhook-Id</code>, and <code>Webhook-Timestamp</code>.',
        'Compass fetches <code>/.well-known/ucp</code>, matches <code>kid</code> in <code>keys[]</code>, checks <code>Content-Digest</code>, and verifies the signature. Tampered or forged requests fail with <code>digest_mismatch</code>, <code>key_not_found</code>, or <code>signature_invalid</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'All UCP verifiers MUST support <code>ES256</code> (ECDSA P-256) as baseline and MAY verify <code>EdDSA</code> (Ed25519) or <code>ES384</code> per published JWK.',
      },
      changes: [
        '+ Maya, /.well-known/ucp, RFC 9421 Verifier & Signed webhook verification headers panel',
        '− Attacker, Unverified Endpoint & Spoofed & duplicate webhook risks panel',
        '~ Refunded cents 8300 → 572',
        '~ Webhook verified spoof! → verified',
      ],
      metrics: { lines: 2, events: 2, refundCents: 572, verified: { v: 'verified', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: '572¢ authentic' }),
          compass: compass({ sub: 'verifies sig1' }),
          verifier: box(398, 214, 'RFC 9421 Verifier', {
            icon: 'shield',
            tone: 'amber',
            sub: 'digest + sig1 + kid check',
            tags: [tag('572¢ verified', 'green')],
          }),
          wellKnown: wellKnown(),
          hearth: hearth({ sub: 'signs POST body' }),
          sigPanel: panel(400, 404, 'Signed webhook verification headers', [
            '+ UCP-Agent: profile=".../.well-known/ucp"',
            '+ Content-Digest: sha-256=:...:',
            '+ Signature-Input: (...);keyid="..."',
            '+ Webhook-Id + Webhook-Timestamp',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'safe UI', fromSide: 'b', toSide: 't', tone: 'slate' }),
          pushSig: link('hearth', 'verifier', { label: 'POST + sig1', tone: 'pink' }),
          fetchKeys: link('verifier', 'wellKnown', { label: 'keys[].kid', fromSide: 't', toSide: 'l', tone: 'teal', heads: 'both' }),
          deliverOk: link('verifier', 'compass', { label: 'verified', tone: 'green' }),
        },
        [
          { path: ['pushSig', 'deliverOk'], pattern: ['hook', 'sig'], rate: 0.9 },
          { path: ['fetchKeys'], kind: 'sig', bounce: true, back: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Owner & snap',
      chapter: 'technique',
      title: 'Ownership checks and full-snapshot pushes make retries idempotent',
      body: [
        'Valid signatures alone are not enough: an attacker at <code>evil.example/.well-known/ucp</code> could sign fake events for <code>ord_91</code> with their own key. Compass must also authorize order ownership, confirming <code>UCP-Agent</code> matches <code>ord_91</code>’s Business.',
        'Hearth &amp; Roam then pushes <code>evt_3</code> (<code>delivered</code>, <code>3</code> fulfillment events) twice over a flaky network. Every webhook payload is the complete current-state <code>Order</code> snapshot, not a partial delta.',
        'Using <code>Webhook-Id</code> deduplication, <code>Webhook-Timestamp</code> ordering, and full-snapshot replacement, Compass stays strictly idempotent with <code>572</code> cents refunded.',
      ],
      callout: {
        kind: 'tip',
        text: 'Respond quickly with <code>2xx</code> HTTP status on verified webhooks, then process and persist the snapshot asynchronously.',
      },
      changes: [
        '+ Ownership & Snapshot Gate, evt_3 full snapshot panel & Snapshot & ownership rules panel',
        '− /.well-known/ucp, RFC 9421 Verifier & Signed webhook verification headers panel',
        '~ Fulfillment events 2 → 3',
        '~ Webhook verified verified → idempotent',
      ],
      metrics: { lines: 2, events: 3, refundCents: 572, verified: { v: 'idempotent', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'ord_91 delivered' }),
          compass: compass({ sub: 'stores snapshot' }),
          ownerGate: box(398, 178, 'Ownership & Snapshot Gate', {
            icon: 'lock',
            tone: 'green',
            sub: 'signer == ord_91 Business',
            tags: [tag('Webhook-Id dedup', 'green'), tag('full snapshot', 'teal')],
          }),
          hearth: hearth({ sub: 'pushes evt_3 x2' }),
          idempPanel: panel(236, 404, 'Snapshot & ownership rules', [
            '+ Reject if signer != ord_91 shop',
            '+ Dedup retries via Webhook-Id',
            '+ Order via Webhook-Timestamp',
            '+ Replace state with full snapshot',
          ]),
          snapNote: panel(564, 404, 'evt_3 full snapshot', [
            '+ id: "ord_91" (full order)',
            '+ events: [evt_1, evt_2, evt_3]',
            '+ adjustments: [adj_1, adj_2]',
            '# not an incremental delta',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'delivered', fromSide: 'b', toSide: 't', tone: 'slate' }),
          retryPush: link('hearth', 'ownerGate', { label: 'evt_3 x2', tone: 'pink' }),
          applyOnce: link('ownerGate', 'compass', { label: 'idempotent', tone: 'green' }),
        },
        [{ path: ['retryPush', 'applyOnce'], pattern: ['hook', 'sig'], rate: 0.9 }],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Full-snapshot webhooks trade payload size for simple idempotency',
      body: [
        'Pushing the full <code>Order</code> entity on every webhook simplifies retries and out-of-order delivery. Compass never loses state if an earlier notification arrived late.',
        'The trade-off is larger payloads as <code>line_items[]</code>, <code>events[]</code>, and <code>adjustments[]</code> accumulate over time. Platforms must also run a public HTTPS endpoint verifying RFC 9421 signatures.',
        'When webhooks drop beyond Business retries or a buyer opens history fresh, Compass falls back to <code>GET /orders/{id}</code> (or MCP <code>get_order</code>). Access uses buyer authorization or platform credentials.',
      ],
      callout: {
        kind: 'insight',
        text: 'Rely on signed webhooks as the primary update channel and keep <code>GET /orders/{id}</code> as your reconciliation safety net.',
      },
      changes: [
        '+ GET /orders/{id} box & Full-snapshot push trade-offs panel',
        '− evt_3 full snapshot & Snapshot & ownership rules panel',
        '~ Ownership & Snapshot Gate highlights reconciliation trade-offs',
        '~ Webhook verified idempotent → verified',
      ],
      metrics: { lines: 2, events: 3, refundCents: 572, verified: { v: 'verified', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'opens history' }),
          compass: compass({ sub: 'hook + GET' }),
          ownerGate: box(398, 128, 'Ownership & Snapshot Gate', {
            icon: 'shield',
            tone: 'amber',
            sub: 'public HTTPS · sig + owner',
            tags: [tag('larger payloads', 'amber'), tag('zero delta drift', 'green')],
          }),
          getFallbackBox: box(398, 268, 'GET /orders/{id}', {
            icon: 'service',
            tone: 'blue',
            sub: 'reconciliation fallback',
          }),
          hearth: hearth({ sub: 'push + GET' }),
          tradePanel: panel(400, 412, 'Full-snapshot push trade-offs', [
            '+ Zero delta-ordering drift',
            '+ Reconcile via GET /orders/{id}',
            '! Larger payload as logs grow',
            '! Public RFC 9421 endpoint needed',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'views ord_91', fromSide: 'b', toSide: 't', tone: 'slate' }),
          pushPath: link('hearth', 'ownerGate', { label: 'push snap', fromSide: 'l', toSide: 'r', fromShift: -10, mid: 0.45, tone: 'pink' }),
          toComp: link('ownerGate', 'compass', { label: 'verified', fromSide: 'l', toSide: 'r', toShift: -10, mid: 0.55, tone: 'green' }),
          getToBox: link('compass', 'getFallbackBox', { label: 'GET fallback', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.45, style: 'dashed', tone: 'blue', heads: 'both' }),
          boxToBiz: link('getFallbackBox', 'hearth', { label: 'reconcile', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.55, style: 'dashed', tone: 'blue', heads: 'both' }),
        },
        [
          { path: ['pushPath', 'toComp'], pattern: ['hook', 'sig'], rate: 0.8 },
          { path: ['getToBox', 'boxToBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.65 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: immutable orders, events, adjustments, and signed webhooks',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Order lifecycle boundary:</b> <code>dev.ucp.shopping.order</code> takes over after checkout via <code>GET /orders/{id}</code>, MCP <code>get_order</code>, <code>permalink_url</code>, and configured <code>webhook_url</code> pushes.</li>'
          + '<li><b>Immutable line items:</b> Every line ever on the order stays in <code>line_items[]</code> with integer <code>quantity</code> (<code>original</code>, <code>total</code>, <code>fulfilled</code>) deriving <code>processing</code>, <code>partial</code>, <code>fulfilled</code>, or <code>removed</code>.</li>'
          + '<li><b>Promises vs facts:</b> <code>fulfillment.expectations[]</code> track buyer-facing promises that can split or merge, while append-only <code>fulfillment.events[]</code> record real shipments bounded only by <code>scale</code>.</li>'
          + '<li><b>Explicit money ledger:</b> Append-only <code>adjustments[]</code> record refunds, returns, disputes, and catch-weight settlements without rewriting paid totals in place.</li>'
          + '<li><b>Signed snapshots:</b> Webhooks pair <code>UCP-Agent</code> and <code>Content-Digest</code> (RFC 9530) with RFC 9421 <code>Signature-Input</code> and <code>Signature</code>. Ownership checks, <code>Webhook-Id</code>, <code>Webhook-Timestamp</code>, and full snapshots ensure idempotency.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>The Payment Trust Triangle &amp; Payment Handlers</b>. How UCP separates Platform, Business, Credential Provider, and PSP to keep PCI scope small.',
      },
      changes: [
        '+ Order Capability Hub & v2026-08-25 order summary panel',
        '− Ownership & Snapshot Gate, GET /orders/{id} & Full-snapshot push trade-offs panel',
      ],
      metrics: { lines: 2, events: 3, refundCents: 572, verified: { v: 'verified', tone: 'good' } },
      scene: scene(
        {
          maya: maya({ sub: 'ord_91 complete' }),
          compass: compass({ sub: 'synced' }),
          orderHub: box(398, 214, 'Order Capability Hub', {
            icon: 'layers',
            tone: 'orange',
            sub: 'lines · events · adjustments',
            tags: [tag('RFC 9421 signed', 'green'), tag('full snapshot', 'teal')],
          }),
          hearth: hearth({ sub: 'MoR · source' }),
          recapPanel: panel(400, 404, 'v2026-08-25 order summary', [
            '+ lines: original/total/fulfilled',
            '+ events[]: append-only shipments',
            '+ adjustments[]: explicit ledger',
            '+ webhooks: RFC 9421 + full snap',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'receipt & track', fromSide: 'b', toSide: 't', tone: 'slate' }),
          pushSnap: link('hearth', 'orderHub', { label: 'signed snap', tone: 'pink', heads: 'both' }),
          toComp: link('orderHub', 'compass', { label: 'GET | hook', tone: 'blue', heads: 'both' }),
        },
        [
          { path: ['pushSnap', 'toComp'], pattern: ['hook', 'sig'], rate: 0.85 },
        ],
      ),
    },
  ],
};
