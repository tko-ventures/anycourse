import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Booker / Guest), Compass (Platform), VaultPay (Credential Provider),
// Pinecrest Lodge (Partner Lodging Business / MoR), and ClearSettle (PSP / Acquirer).
const maya = (o = {}) =>
  box(96, 66, 'Maya', { icon: 'user', tone: 'slate', sub: 'Oct 9–11 · 2 nights', ...o });

const compass = (o = {}) =>
  box(96, 204, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const vaultpay = (o = {}) =>
  box(96, 352, 'VaultPay', { icon: 'key', tone: 'violet', sub: 'CP · wallet', ...o });

const pinecrest = (o = {}) =>
  box(696, 204, 'Pinecrest Lodge', { icon: 'service', tone: 'orange', sub: 'pinecrest.example · MoR', ...o });

const clearsettle = (o = {}) =>
  box(696, 352, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'PSP · Acquirer', ...o });

export default {
  id: 'lodging-booking',
  title: 'Lodging Booking: Stays, Rate Plans & Cancellations (Draft)',
  summary: 'Draft lodging stays, rate plans, guest roles, payment terms, and cancellation policies (main@6ebfda2).',
  minutes: 10,
  level: 'intermediate',
  checks: {
    // Step 7 cites the literal 37-char capability ID `dev.ucp.common.payment.authentication`.
    ignore: ['long-text@step 7'],
  },
  metrics: [
    { key: 'nights', label: 'Stay nights' },
    { key: 'depCents', label: 'Deposit due', unit: '¢' },
    { key: 'tier', label: 'Cancel tier' },
    { key: 'status', label: 'Booking status' },
  ],
  legend: ['ucp', 'profile', 'token', 'fail'],
  goals: [
    { text: 'Why flat retail line_items fail dates, occupancy, and split settlement', step: 2 },
    { text: 'How compound stays and rate plans model dynamic nights and capacity', step: 3 },
    { text: 'How booker, guest pool, and guest assignments drive the 6-state lifecycle', step: 4 },
    { text: 'How payment terms and polymorphic token binding split deposit dues', step: 5 },
    { text: 'How cancellation policies classify refundability and rate-plan overrides', step: 6 },
  ],
  quiz: [
    {
      q: 'Maya uses Compass to book a cabin at Pinecrest Lodge for two colleagues (<code>gst_01</code> as <code>primary</code> and <code>gst_02</code> as <code>accompanying</code>) while Maya is the legal <code>booker</code>. Which rule holds before Pinecrest can mark <code>bks_pine_01</code> <code>ready_for_complete</code>?',
      options: [
        'Compass sets guest.id to Maya’s cross-merchant account UUID so Pinecrest links loyalty across properties',
        'Pinecrest preserves Compass’s opaque guest.id strings and verifies a named booker or primary guest',
        'Compass sends full passport numbers and ages in guests[] on create_booking_session before ready',
        'Pinecrest merges booker and guests[] into one buyer record and rejects any unrecognized guest role',
      ],
      answer: 1,
      why: 'Under <code>dev.ucp.lodging.booking</code>, <code>guest.id</code> is a session-scoped opaque identifier allocated by the Platform without PII or cross-merchant tracking. Once reaching <code>ready_for_complete</code>, an identified lead (<code>booker</code> or <code>primary</code> guest) is required, while unrecognized roles default to <code>accompanying</code>.',
    },
    {
      q: 'Pinecrest Lodge splits Maya’s <code>45000</code>¢ stay into a <code>15000</code>¢ <code>immediate</code> deposit and <code>30000</code>¢ due at check-in under <code>pt_deposit_checkin</code>. How must Compass complete the booking?',
      options: [
        'Include selected_term_id on POST /complete and tokenize the card under dev.ucp.shopping.checkout',
        'Submit totals[] summing to 15000¢ today while moving the 30000¢ check-in charge out of totals',
        'Split payment across two instruments by sending selected_term_id on create_booking_session',
        'Select pt_deposit_checkin via PUT, bind the token to dev.ucp.lodging.booking, and omit term ID on complete',
      ],
      answer: 3,
      why: 'Root <code>totals[]</code> always states the all-in <code>45000</code>¢ stay liability, while <code>payment.terms[]</code> models timing. Compass selects <code>selected_term_id</code> via <code>PUT</code>, binds the token polymorphically to <code>dev.ucp.lodging.booking</code>, and omits <code>selected_term_id</code> on <code>complete</code>.',
    },
    {
      q: 'Pinecrest Lodge attaches a response-wide cancellation policy (<code>refundability: "refundable"</code> until 7 days prior, 50% penalty 2–6 days out) plus a policy targeting <code>$.stays[0]</code> with <code>refundability: "non_refundable"</code>. How must Compass treat <code>$.stays[0]</code>?',
      options: [
        'Apply the non_refundable override alone to $.stays[0] and render any paired disclosure warning prominently',
        'Merge both policies so the stay stays free to cancel 7 days out and non-refundable inside 48 hours',
        'Send an updated cancellation policy in PUT /booking-sessions to override Pinecrest’s non-refundable rule',
        'Keep the default refundable classification because omitting applies_to makes a policy take top precedence',
      ],
      answer: 0,
      why: '<code>policies[]</code> are response-only business facts, never merged across same-type entries. Longest-prefix <code>applies_to</code> precedence makes <code>$.stays[0]</code> replace the root default completely, pairing with a non-collapsible <code>presentation: "disclosure"</code> warning.',
    },
    {
      q: 'Compass calls <code>POST /booking-sessions/bks_pine_01/complete</code> and Pinecrest returns <code>status: "complete_in_progress"</code> with a 3DS challenge Action. What is true during this phase and once <code>completed</code> arrives?',
      options: [
        'Compass updates guest emails via PUT while 3DS runs, and checks confirmation.label inside in-progress',
        'Receiving action.done proves settlement succeeded, so Compass displays confirmation without polling GET',
        'confirmation is omitted and PUT is locked until GET returns completed; completed freezes the snapshot',
        'Pinecrest keeps continue_url mandatory after completed so Maya can mutate stay dates later over PUT',
      ],
      answer: 2,
      why: 'During <code>complete_in_progress</code>, <code>PUT</code> is forbidden and <code>confirmation</code> MUST be omitted. <code>action.done</code> only signals Compass to unmount the frame and poll <code>GET</code> until <code>completed</code> attaches <code>confirmation</code>, freezes the reservation, and drops <code>continue_url</code>.',
    },
  ],
  steps: [
    {
      short: 'Draft setup',
      chapter: 'setup',
      title: 'Compass discovers Pinecrest Lodge’s Draft lodging profile',
      body: [
        'Maya asks Compass to book a <code>2</code>-night mountain cabin stay (October 9–11, 2026) at Hearth &amp; Roam’s partner <b>Pinecrest Lodge</b> (<code>pinecrest.example</code>).',
        'Compass fetches <code>/.well-known/ucp</code> and finds the <b>Draft (main@6ebfda2)</b> service <code>dev.ucp.lodging</code>. It exposes REST <code>/booking-sessions</code> endpoints and MCP tools like <code>create_booking_session</code>.',
        'These lodging schemas sit outside frozen <code>v2026-08-25</code>. Both <code>dev.ucp.lodging.booking</code> and <code>dev.ucp.lodging.policy.cancellation</code> carry a <code>Draft (main@6ebfda2)</code> badge.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>Draft (main@6ebfda2)</code> contracts are post-<code>v2026-08-25</code> working drafts whose fields and bindings can still change.',
      },
      metrics: { nights: 2, depCents: null, tier: 'unknown', status: 'discovery' },
      scene: scene(
        {
          maya: maya(),
          compass: compass(),
          profileHub: box(398, 204, '/.well-known/ucp', {
            icon: 'file',
            tone: 'teal',
            sub: 'dev.ucp.lodging',
            tags: [tag('Draft main@6ebfda2', 'amber')],
          }),
          pinecrest: pinecrest(),
          setupPanel: panel(398, 414, 'Draft (main@6ebfda2) discovery', [
            '# Outside frozen v2026-08-25',
            '+ service: dev.ucp.lodging',
            '+ REST: POST /booking-sessions',
            '+ MCP: create_booking_session',
            '+ ext: ...policy.cancellation',
          ]),
        },
        {
          mayaAsk: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'book cabin', tone: 'slate' }),
          getProf: link('compass', 'profileHub', { label: 'UCP-Agent', tone: 'blue' }),
          bizProf: link('profileHub', 'pinecrest', { label: 'lodging JSON', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['mayaAsk', 'getProf', 'bizProf'], kind: 'profile', bounce: true, back: 'profile', rate: 0.8 }],
      ),
    },
    {
      short: 'Retail gap',
      chapter: 'problem',
      title: 'Flat retail line_items fail dates, occupancy, and split settlement',
      body: [
        'Before using lodging schemas, Compass tries booking Maya’s stay through retail <code>dev.ucp.shopping.checkout</code> using flat <code>line_items</code> (<code>quantity: 2</code>) and shipping fulfillment.',
        'Retail lines lack check-in/check-out date windows, adult and child room capacity bounds, separate legal buyer vs occupant records, and check-in payment schedules.',
        'Modeling fails: nights drop to <code>0</code>, retail checkout demands the full <code>45000</code>¢ upfront, and cancellation rules hide inside plain HTML <code>links[]</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Hotel bookings are time-bound capacity contracts, not shipped SKUs: flat quantities cannot enforce room occupancy or check-in settlement.',
      },
      changes: [
        '+ Retail Mismatch & Why retail checkout fails panel',
        '− /.well-known/ucp & Draft (main@6ebfda2) discovery panel',
        '~ Stay nights 2 → 0',
        '~ Deposit due 45000¢ upfront',
        '~ Cancel tier unknown → HTML links[]',
        '~ Booking status discovery → mismatch',
      ],
      metrics: {
        nights: { v: 0, tone: 'bad' },
        depCents: { v: 45000, tone: 'bad' },
        tier: { v: 'HTML links[]', tone: 'bad' },
        status: { v: 'mismatch', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ state: 'dim', sub: 'wants 2 nights' }),
          compass: compass({ sub: 'tries line_items[]' }),
          mismatch: box(366, 204, 'Retail Mismatch', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'flat qty · no stay window',
            tags: [tag('45000c upfront', 'red'), tag('HTML links[]', 'amber')],
          }),
          pinecrest: pinecrest({ tone: 'red', state: 'down', sub: 'rejects retail shape' }),
          probPanel: panel(398, 418, 'Why retail checkout fails', [
            '! line_items: no start/end dates',
            '! no adults/children capacity',
            '! no buyer vs occupant split',
            '! demands 45000c now; HTML ToS',
          ]),
        },
        {
          tryRetail: link('compass', 'mismatch', { label: 'quantity: 2', tone: 'blue' }),
          rejectRetail: link('mismatch', 'pinecrest', { label: 'mismatch', style: 'fail', labelAt: 0.72 }),
        },
        [
          { path: ['tryRetail'], kind: 'ucp', rate: 0.9 },
          { path: ['rejectRetail'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Stay binding',
      chapter: 'solution',
      title: 'Compound stays[] bind dates, occupancy, and rate plans',
      body: [
        'Compass switches to <code>dev.ucp.lodging.booking</code> via <code>POST /booking-sessions</code>, sending <code>property.id</code> and a <code>stays[]</code> unit. Each unit pairs <code>accommodation_type</code>, <code>stay_dates</code> (<code>2</code> nights), and <code>occupancy</code> (<code>2</code> adults).',
        'Each stay binds a <span class="term">rate plan</span> (<code>rate_plan</code>): the commercial contract setting nightly rates, inclusions, and refund rules, like Flexible BAR vs Non-Refundable Advance.',
        'Pinecrest Lodge verifies cabin availability and <code>capacity</code> limits, creating <code>bks_pine_01</code> as <code>incomplete</code>. Root <code>totals[]</code> sums <code>40000</code>¢ room subtotal, <code>1000</code>¢ fee, and <code>4000</code>¢ tax to <code>45000</code>¢.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>stays[].totals</code> sums the full <code>stay_dates</code> window, never one night; optional per-night lines live inside the root <code>subtotal</code> entry’s <code>lines[]</code>.',
      },
      changes: [
        '+ Stay Binding · Draft zone, stays[0]: Timber Cabin, rate_plan & totals[] & Compound stay bks_pine_01 panel',
        '− Retail Mismatch & Why retail checkout fails panel',
        '~ Stay nights 0 → 2',
        '~ Deposit due 45000 (awaiting terms)',
        '~ Cancel tier HTML links[] → links[] only',
        '~ Booking status mismatch → incomplete',
      ],
      metrics: {
        nights: { v: 2, tone: 'good' },
        depCents: 45000,
        tier: 'links[] only',
        status: 'incomplete',
      },
      scene: scene(
        {
          maya: maya({ sub: '2 adults · cabin' }),
          compass: compass({ sub: 'POST /booking-sessions' }),
          stayZone: zone(398, 176, 344, 236, 'Stay Binding · Draft', {
            tone: 'teal',
            sub: 'bks_pine_01',
          }),
          stayUnit: box(398, 122, 'stays[0]: Timber Cabin', {
            icon: 'layers',
            tone: 'teal',
            sub: '2 nights · 2 adults <= cap',
          }),
          rateBox: box(398, 222, 'rate_plan & totals[]', {
            icon: 'file',
            tone: 'orange',
            sub: 'Flexible BAR · 45000¢ all-in',
            tags: [tag('status: incomplete', 'amber')],
          }),
          pinecrest: pinecrest({ sub: 'checks capacity + stock' }),
          stayPanel: panel(398, 418, 'Compound stay bks_pine_01', [
            '+ property.id + stay_dates (2 nts)',
            '+ accommodation_type + capacity',
            '+ rate_plan: Flexible BAR',
            '+ totals: 40k + 1k fee + 4k tax',
            '= 45000c all-in stay liability',
          ]),
        },
        {
          mayaPick: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'picks cabin', tone: 'slate' }),
          postStay: link('compass', 'stayUnit', { fromSide: 'r', toSide: 'l', label: 'POST stay', tone: 'blue' }),
          bindRate: link('stayUnit', 'rateBox', { fromSide: 'b', toSide: 't', label: 'binds rate', tone: 'teal' }),
          bizPrice: link('rateBox', 'pinecrest', { fromSide: 'r', toSide: 'l', label: '45000¢', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mayaPick', 'postStay', 'bindRate', 'bizPrice'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Guest roles',
      chapter: 'technique',
      title: 'Decoupled booker, guest pool, and guest assignments advance lifecycle',
      body: [
        'Lodging separates the legal <code>booker</code> from cabin occupants (<code>guests[]</code>) for proxy, corporate, or multi-stay bookings. Platforms mint opaque, session-scoped <code>guest.id</code> values without PII or cross-merchant tracking.',
        'Compass avoids sending occupant identity fields before readiness. It then sends full-replacement <code>PUT /booking-sessions/bks_pine_01</code> adding <code>booker</code>, <code>guests[]</code> (<code>gst_01</code>, <code>gst_02</code>), and a <span class="term">guest assignment</span> per stay.',
        'Each guest assignment links a stay to a root guest via <code>guest_id</code> and <code>role</code> (<code>primary</code> or <code>accompanying</code>). Valid capacity moves along the 6-state lifecycle to <code>ready_for_complete</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Before <code>ready_for_complete</code>, an identified lead (<code>booker</code> or <code>primary</code> guest) is required. Escalations use <code>requires_escalation</code> and <code>continue_url</code>.',
      },
      changes: [
        '+ Booker & guests[], stays[0].guest_assignments & 6-state lifecycle & roles panel',
        '− Stay Binding · Draft zone, stays[0]: Timber Cabin & rate_plan & totals[]',
        '~ Booking status incomplete → ready_for_complete',
      ],
      metrics: {
        nights: 2,
        depCents: 45000,
        tier: 'links[] only',
        status: { v: 'ready_for_complete', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'booker + gst_01' }),
          compass: compass({ sub: 'PUT full state' }),
          guestPool: box(398, 122, 'Booker & guests[]', {
            icon: 'users',
            tone: 'slate',
            sub: 'booker · gst_01, gst_02',
          }),
          stayMap: box(398, 240, 'stays[0].guest_assignments', {
            icon: 'layers',
            tone: 'teal',
            sub: 'primary + accompanying',
            tags: [tag('ready_for_complete', 'green')],
          }),
          pinecrest: pinecrest({ sub: 'validates lead + cap' }),
          rolePanel: panel(398, 418, '6-state lifecycle & roles', [
            '+ incomplete -> ready_for_complete',
            '+ booker: legal buyer; guests: ids',
            '+ guest.id: opaque platform scope',
            '+ escalation -> requires_escalation',
          ]),
        },
        {
          mayaData: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'guest info', tone: 'slate' }),
          putPool: link('compass', 'guestPool', { fromSide: 'r', toSide: 'l', label: 'PUT pool', tone: 'blue' }),
          mapGuest: link('guestPool', 'stayMap', { fromSide: 'b', toSide: 't', label: 'guest_id + role', tone: 'teal' }),
          bizValid: link('stayMap', 'pinecrest', { fromSide: 'r', toSide: 'l', label: 'lead ok', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['mayaData', 'putPool', 'mapGuest', 'bizValid'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Pay terms',
      chapter: 'technique',
      title: 'Payment terms and polymorphic token binding split deposit dues',
      body: [
        'Maya selects Pinecrest Lodge’s deposit plan via <code>PUT</code> (<code>selected_term_id: "pt_deposit_checkin"</code>). Reusing <code>dev.ucp.common.payment.terms</code> (extended to lodging in <code>main@6ebfda2</code>), Pinecrest splits <code>45000</code>¢ into <code>15000</code>¢ <code>immediate</code> plus <code>30000</code>¢ <code>deferred</code> at check-in.',
        'Schedule amounts sum strictly to the <code>45000</code>¢ all-in total, and any property-collected dues carry a <code>presentation: "disclosure"</code> warning targeting <code>$.payment.terms[0].schedules[1]</code>.',
        'Next, VaultPay calls <code>POST /tokenize</code> with polymorphic <code>binding</code> set to <code>dev.ucp.lodging.booking</code> and ID <code>bks_pine_01</code>, locking the single-use card token to this cabin session.',
      ],
      callout: {
        kind: 'tip',
        text: 'Omit <code>selected_term_id</code> on <code>create</code> and <code>complete</code>: selection runs via <code>update</code>, while <code>complete</code> passes the instrument (or <code>payment: {}</code> if no upfront guarantee applies).',
      },
      changes: [
        '+ VaultPay, ClearSettle, payment.terms[0], Token Binding & Payment terms & binding panel',
        '− Booker & guests[], stays[0].guest_assignments & 6-state lifecycle & roles panel',
        '~ Deposit due 45000 → 15000',
      ],
      metrics: {
        nights: 2,
        depCents: { v: 15000, tone: 'good' },
        tier: 'links[] only',
        status: 'ready_for_complete',
      },
      scene: scene(
        {
          maya: maya({ sub: 'picks deposit term' }),
          compass: compass({ sub: 'selected_term_id' }),
          vaultpay: vaultpay({ sub: 'POST /tokenize' }),
          termsBox: box(398, 118, 'payment.terms[0]', {
            icon: 'clock',
            tone: 'teal',
            sub: '15000¢ now + 30000¢ check-in',
            tags: [tag('sums to 45000c', 'green')],
          }),
          bindBox: box(398, 246, 'Token Binding', {
            icon: 'lock',
            tone: 'violet',
            sub: 'dev.ucp.lodging.booking',
          }),
          pinecrest: pinecrest({ sub: 'discloses balance' }),
          clearsettle: clearsettle({ sub: 'awaits 15000¢' }),
          payPanel: panel(398, 418, 'Payment terms & binding', [
            '+ immediate: 15000c at complete',
            '+ deferred: 30000c at check-in',
            '+ binding.type: ...lodging.booking',
            '+ omit selected_term_id on complete',
          ]),
        },
        {
          mayaTerm: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'deposit', tone: 'slate' }),
          putTerm: link('compass', 'termsBox', { fromSide: 'r', toSide: 'l', label: 'PUT term', tone: 'blue' }),
          termBiz: link('termsBox', 'pinecrest', { fromSide: 'r', toSide: 'l', toShift: -12, label: 'pt_deposit', tone: 'teal' }),
          mintTok: link('vaultpay', 'bindBox', { fromSide: 'r', toSide: 'l', label: 'POST /tokenize', tone: 'violet' }),
          boundBiz: link('bindBox', 'pinecrest', { fromSide: 'r', toSide: 'l', toShift: 12, label: 'bks_pine_01', tone: 'violet' }),
          pspLink: link('pinecrest', 'clearsettle', { fromSide: 'b', toSide: 't', style: 'dashed', label: '15000¢ cap', tone: 'green' }),
        },
        [
          { path: ['mayaTerm', 'putTerm', 'termBiz'], kind: 'ucp', rate: 0.75 },
          { path: ['mintTok', 'boundBiz'], kind: 'token', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Cancel rules',
      chapter: 'technique',
      title: 'Cancellation policies classify refundability and rate-plan overrides',
      body: [
        'Before paying her <code>15000</code>¢ deposit, Maya asks whether she can cancel. Pinecrest Lodge enables Draft extension <code>dev.ucp.lodging.policy.cancellation</code> to publish machine-readable rules inside core <code>policies[]</code>.',
        'A <span class="term">cancellation policy</span> is a response-only business rule stating tri-state <code>refundability</code> (<code>refundable</code>, <code>partially_refundable</code>, or <code>non_refundable</code>). Cutoff schedules appear in <code>description</code> alongside an optional <code>url</code>.',
        'Pinecrest defines tiered windows: free cancel <code>>= 7</code> days out (<code>refundable</code>), <code>50%</code> penalty <code>2–6</code> days out, and non-refundable under <code>48</code> hours. Narrowest <code>applies_to</code> JSONPath wins for non-refundable rate overrides plus a <code>disclosure</code> warning.',
      ],
      callout: {
        kind: 'insight',
        text: 'Platforms never merge same-type policies. A root entry sets the default, while a deeper <code>applies_to</code> rule such as <code>$.stays[0]</code> replaces it completely.',
      },
      changes: [
        '+ policies[]: cancellation, applies_to Precedence & Tiered cancellation policies[] panel',
        '− payment.terms[0], Token Binding & Payment terms & binding panel',
        '~ Cancel tier links[] only → refundable',
      ],
      metrics: {
        nights: 2,
        depCents: 15000,
        tier: { v: 'refundable', tone: 'good' },
        status: 'ready_for_complete',
      },
      scene: scene(
        {
          maya: maya({ sub: 'checks cancel rules' }),
          compass: compass({ sub: 'reads policies[]' }),
          vaultpay: vaultpay({ state: 'dim', sub: 'token ready' }),
          polBox: box(398, 110, 'policies[]: cancellation', {
            icon: 'file',
            tone: 'teal',
            sub: '>=7d free · 2-6d 50% · <48h none',
          }),
          overBox: box(398, 232, 'applies_to Precedence', {
            icon: 'filter',
            tone: 'amber',
            sub: '$.stays[0] wins if present',
            tags: [tag('refundable (>=7d)', 'green')],
          }),
          pinecrest: pinecrest({ sub: 'policies[] response-only' }),
          clearsettle: clearsettle({ state: 'dim', sub: 'awaits confirm' }),
          polPanel: panel(398, 418, 'Tiered cancellation policies[]', [
            '+ >=7d: refundable (free cancel)',
            '+ 2-6d: partially_refundable (50%)',
            '+ <48h: non_refundable + disclosure',
            '# applies_to override replaces all',
          ]),
        },
        {
          askCan: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'can cancel?', tone: 'slate' }),
          readPol: link('pinecrest', 'polBox', { fromSide: 'l', toSide: 'r', label: 'policies[]', tone: 'orange' }),
          evalOver: link('polBox', 'overBox', { fromSide: 'b', toSide: 't', label: 'longest prefix', tone: 'amber' }),
          toPlat: link('overBox', 'compass', { fromSide: 'l', toSide: 'r', label: 'refundable', tone: 'teal' }),
        },
        [{ path: ['readPol', 'evalOver', 'toPlat'], kind: 'ucp', rate: 0.8 }],
      ),
    },
    {
      short: '3DS actions',
      chapter: 'technique',
      title: 'POST /complete triggers 3DS2 via actions{} in complete_in_progress',
      body: [
        'Maya approves the <code>15000</code>¢ deposit and tiered cancellation terms. Compass sends <code>POST /booking-sessions/{id}/complete</code> with <code>Idempotency-Key</code> and her bound token, omitting <code>selected_term_id</code>.',
        'Because Maya’s bank requires 3DS2 step-up, Pinecrest Lodge reuses <code>dev.ucp.common.payment.authentication</code> (extended to lodging in <code>main@6ebfda2</code>). It returns <code>status: "complete_in_progress"</code> with <code>...payment.three_ds_challenge</code> inside response-only <code>actions{}</code>.',
        'Compass mounts the issuer’s ACS challenge URL, completes <code>action.ready</code> → <code>action.done</code> (falling back to <code>continue_url</code> on dismissal), and polls <code>GET</code>. While <code>complete_in_progress</code>, <code>PUT</code> is forbidden and <code>confirmation</code> is omitted.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>action.done</code> only triggers frame unmount and bounded <code>GET /booking-sessions/{id}</code> polling; Pinecrest controls the transition to <code>completed</code>.',
      },
      changes: [
        '+ Issuer ACS, actions{}: 3DS2 & 3DS2 challenge via actions{} panel',
        '− policies[]: cancellation, applies_to Precedence & Tiered cancellation policies[] panel',
        '~ Booking status ready_for_complete → complete_in_progress',
      ],
      metrics: {
        nights: 2,
        depCents: 15000,
        tier: 'refundable',
        status: { v: 'complete_in_progress', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'enters 3DS OTP' }),
          compass: compass({ sub: 'POST /complete -> GET' }),
          vaultpay: vaultpay({ sub: 'bound token sent' }),
          actBox: box(398, 204, 'actions{}: 3DS2', {
            icon: 'shield',
            tone: 'amber',
            sub: 'action.ready -> action.done',
            tags: [tag('complete_in_progress', 'amber'), tag('PUT locked', 'teal')],
          }),
          acsBox: box(696, 66, 'Issuer ACS', {
            icon: 'shield',
            tone: 'amber',
            sub: '3DS2 challenge UI',
          }),
          pinecrest: pinecrest({ sub: 'omits confirmation' }),
          clearsettle: clearsettle({ sub: 'authorizing 15000¢' }),
          actPanel: panel(398, 418, '3DS2 challenge via actions{}', [
            '+ POST .../complete -> in_progress',
            '+ actions[...three_ds_challenge]',
            '+ action.ready -> action.done -> GET',
            '! PUT forbidden · no confirmation',
          ]),
        },
        {
          mayaOtp: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: '3DS OTP', tone: 'slate' }),
          tokSend: link('vaultpay', 'compass', { fromSide: 't', toSide: 'b', label: 'bound tok', tone: 'violet' }),
          postComp: link('compass', 'actBox', { label: '/complete', tone: 'blue' }),
          emitAct: link('pinecrest', 'actBox', { label: 'actions{}', tone: 'amber' }),
          acsVerify: link('pinecrest', 'acsBox', { fromSide: 't', toSide: 'b', label: '3DS2 auth', tone: 'amber', heads: 'both' }),
          pspAuth: link('pinecrest', 'clearsettle', { fromSide: 'b', toSide: 't', label: '15000¢ auth', tone: 'green' }),
        },
        [
          { path: ['tokSend', 'postComp'], kind: 'token', rate: 0.75 },
          { path: ['emitAct'], kind: 'ucp', rate: 0.75 },
          { path: ['acsVerify'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Confirmed',
      chapter: 'solution',
      title: 'Completed booking returns an immutable confirmation snapshot',
      body: [
        'ClearSettle settles the <code>15000</code>¢ immediate deposit, and Compass’s bounded <code>GET</code> poll receives <code>status: "completed"</code>.',
        'Pinecrest Lodge populates the mandatory <code>confirmation</code> object (required <code>id</code>, plus optional <code>label</code>, <code>pincode</code>, and <code>permalink_url</code>). It omits <code>continue_url</code> and sends Maya’s confirmation email.',
        'The completed booking freezes the <code>2</code>-night stay, <code>45000</code>¢ pricing, and <code>15000</code>¢ + <code>30000</code>¢ schedule. The governing <code>refundable</code> (<code>&gt;=7d</code>) policy locks as an immutable snapshot.',
      ],
      callout: {
        kind: 'tip',
        text: 'Once <code>status</code> reaches <code>completed</code>, no further edits apply: Compass renders <code>confirmation.label</code> and <code>pincode</code> for arrival.',
      },
      changes: [
        '+ booking_confirmation & Immutable booking confirmation panel',
        '− Issuer ACS, actions{}: 3DS2 & 3DS2 challenge via actions{} panel',
        '~ Booking status complete_in_progress → completed',
      ],
      metrics: {
        nights: 2,
        depCents: 15000,
        tier: 'refundable',
        status: { v: 'completed', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'gets email + PIN' }),
          compass: compass({ sub: 'GET completed' }),
          vaultpay: vaultpay({ state: 'dim', sub: 'token consumed' }),
          confBox: box(398, 204, 'booking_confirmation', {
            icon: 'registry',
            tone: 'green',
            sub: 'id · label PN-8472 · pincode',
            tags: [tag('completed', 'green'), tag('immutable snapshot', 'teal')],
          }),
          pinecrest: pinecrest({ sub: 'omits continue_url' }),
          clearsettle: clearsettle({ sub: '15000¢ settled' }),
          confPanel: panel(398, 418, 'Immutable booking confirmation', [
            '+ status: "completed" (no edits)',
            '+ confirmation: id, label, pincode',
            '+ permalink_url · email sent',
            '+ terms + policies[] frozen',
          ]),
        },
        {
          mayaRead: link('compass', 'maya', { fromSide: 't', toSide: 'b', label: 'PN-8472', tone: 'green' }),
          getDone: link('confBox', 'compass', { label: 'GET poll', heads: 'both', tone: 'blue' }),
          bizConf: link('pinecrest', 'confBox', { label: 'confirmation', tone: 'green' }),
          pspCap: link('pinecrest', 'clearsettle', { fromSide: 'b', toSide: 't', label: '15000¢ now', tone: 'green' }),
        },
        [
          { path: ['bizConf', 'getDone', 'mayaRead'], kind: 'ucp', rate: 0.75 },
          { path: ['pspCap'], kind: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Draft limits',
      chapter: 'tradeoff',
      title: 'Draft volatility, expiring holds, and out-of-scope workflows',
      body: [
        'Adopting <code>dev.ucp.lodging.booking</code> today brings three practical engineering trade-offs.',
        'First, <b>Draft (main@6ebfda2)</b> contracts can still change before a dated release. Second, cabin holds expire quickly at <code>expires_at</code> under concurrent demand: stale sessions hit <code>inventory_exhausted</code> (<code>unrecoverable</code>) or <code>totals_changed</code> disclosures.',
        'Third, this Draft models initial booking creation only: post-booking date edits, group room allotments, and negotiated corporate GDS contracts remain outside scope.',
      ],
      callout: {
        kind: 'warn',
        text: 'Honor <code>expires_at</code>, call <code>POST /booking-sessions/{id}/cancel</code> when buyers abandon, and always surface <code>totals_changed</code> disclosures before completion.',
      },
      changes: [
        '+ Draft Schema Drift, Inventory Hold Races, Post-Booking & GDS & Lodging Draft trade-offs panel',
        '− VaultPay, ClearSettle, booking_confirmation & Immutable booking confirmation panel',
        '~ Cancel tier refundable → 3-tier rules',
        '~ Booking status completed → expires_at TTL',
      ],
      metrics: {
        nights: 2,
        depCents: 15000,
        tier: { v: '3-tier rules', tone: 'warn' },
        status: { v: 'expires_at TTL', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'may abandon/edit' }),
          compass: compass({ sub: 'watches expires_at' }),
          driftBox: box(374, 76, 'Draft Schema Drift', {
            icon: 'alert',
            tone: 'amber',
            sub: 'main@6ebfda2 pre-release',
          }),
          raceBox: box(374, 184, 'Inventory Hold Races', {
            icon: 'clock',
            tone: 'red',
            sub: 'expires_at · stock races',
          }),
          scopeBox: box(374, 292, 'Post-Booking & GDS', {
            icon: 'layers',
            tone: 'pink',
            sub: 'edits/groups out of scope',
          }),
          pinecrest: pinecrest({ sub: 'soft holds or optimistic' }),
          tradePanel: panel(398, 422, 'Lodging Draft trade-offs', [
            '! Draft main@6ebfda2 may break',
            '! expires_at -> inventory_exhausted',
            '! totals_changed needs disclosure',
            '! post-booking edits out of scope',
          ]),
        },
        {
          mayaCan: link('maya', 'compass', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'abandons', tone: 'slate' }),
          c1: link('compass', 'driftBox', { fromSide: 'r', toSide: 'l', fromShift: -12, mid: 0.36, label: 'schema pin', tone: 'amber' }),
          h1: link('pinecrest', 'driftBox', { fromSide: 'l', toSide: 'r', fromShift: -12, mid: 0.36, label: 'draft edits', tone: 'amber' }),
          c2: link('compass', 'raceBox', { fromSide: 'r', toSide: 'l', label: '/cancel', tone: 'red' }),
          h2: link('pinecrest', 'raceBox', { fromSide: 'l', toSide: 'r', label: 'sold out', style: 'fail', labelAt: 0.28 }),
          c3: link('compass', 'scopeBox', { fromSide: 'r', toSide: 'l', fromShift: 12, mid: 0.36, label: 'permalink', tone: 'pink' }),
          h3: link('pinecrest', 'scopeBox', { fromSide: 'l', toSide: 'r', fromShift: 12, mid: 0.36, label: 'direct edits', tone: 'pink' }),
        },
        [
          { path: ['c1'], kind: 'profile', rate: 0.55 },
          { path: ['h2'], kind: 'fail', rate: 0.7 },
          { path: ['c3'], kind: 'ucp', rate: 0.55 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: Lodging stays, rate plans, terms, and cancellations (Draft)',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Draft (main@6ebfda2) scope:</b> <code>dev.ucp.lodging</code> (<code>/booking-sessions</code>, <code>create_booking_session</code>) and <code>dev.ucp.lodging.booking</code> are pre-release drafts outside <code>v2026-08-25</code>.</li>'
          + '<li><b>Compound stays &amp; roles:</b> <code>stays[]</code> binds <code>accommodation_type</code>, <code>stay_dates</code>, <code>occupancy</code>, and <b>rate plan</b>. Decoupled <code>booker</code>, <code>guests[]</code>, and <b>guest assignment</b> rows advance the 6-state lifecycle.</li>'
          + '<li><b>Cross-vertical payments:</b> <code>dev.ucp.common.payment.terms</code> splits <code>15000</code>¢ immediate plus <code>30000</code>¢ check-in dues summing to <code>45000</code>¢, paired with polymorphic token <code>binding</code> and 3DS2 <code>actions{}</code>.</li>'
          + '<li><b>Structured cancellations:</b> <code>dev.ucp.lodging.policy.cancellation</code> adds <code>refundability</code> tiers onto <code>policies[]</code> with longest-prefix <code>applies_to</code> precedence before freezing <code>confirmation</code>.</li>'
          + '<li><b>Draft trade-offs:</b> Isolate evolving <code>main@6ebfda2</code> schemas, honor <code>expires_at</code> holds and <code>totals_changed</code> notices, and handle post-booking edits outside initial flows.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Authoring Custom Extensions &amp; New Verticals</b>. How practitioners design, compose, validate, and publish their own reverse-domain extensions.',
      },
      changes: [
        '+ VaultPay, ClearSettle, Lodging Booking Hub & Lodging booking summary panel',
        '− Draft Schema Drift, Inventory Hold Races, Post-Booking & GDS & Lodging Draft trade-offs panel',
        '~ Cancel tier 3-tier rules → refundable',
        '~ Booking status expires_at TTL → completed',
      ],
      metrics: {
        nights: 2,
        depCents: 15000,
        tier: { v: 'refundable', tone: 'good' },
        status: { v: 'completed', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'PN-8472 confirmed' }),
          compass: compass({ sub: 'REST / MCP client' }),
          vaultpay: vaultpay({ sub: 'bound token' }),
          hub: box(398, 204, 'Lodging Booking Hub', {
            icon: 'service',
            tone: 'teal',
            sub: 'stays · terms · policies[]',
            tags: [tag('Draft main@6ebfda2', 'amber'), tag('15000c + 30000c', 'green')],
          }),
          pinecrest: pinecrest({ sub: 'MoR · PN-8472 frozen' }),
          clearsettle: clearsettle({ sub: '15000¢ settled' }),
          recapPanel: panel(398, 418, 'Lodging booking summary', [
            '+ stays[] + rate_plan + guests[]',
            '+ payment.terms + token binding',
            '+ policies[] cancellation tiers',
            '+ 3DS actions{} -> confirmation',
          ]),
        },
        {
          mayaAsk: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: '2 nights', tone: 'slate' }),
          tokLink: link('vaultpay', 'compass', { fromSide: 't', toSide: 'b', label: 'bound tok', tone: 'violet' }),
          toHub: link('compass', 'hub', { label: 'booking session', tone: 'blue' }),
          toBiz: link('hub', 'pinecrest', { label: 'completed', tone: 'orange', heads: 'both' }),
          toPsp: link('pinecrest', 'clearsettle', { fromSide: 'b', toSide: 't', label: '15000¢ now', tone: 'green' }),
        },
        [
          { path: ['tokLink', 'toHub', 'toBiz'], kind: 'token', rate: 0.75 },
          { path: ['toPsp'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
  ],
};
