import { box, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// and ClearSettle (PSP) driving checkout session chk_91 across all 6 states.
const maya = (o = {}) =>
  box(96, 86, 'Maya', { icon: 'user', tone: 'slate', sub: 'Shopper · 8300¢', ...o });

const compass = (o = {}) =>
  box(96, 218, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const session = (o = {}) =>
  box(398, 218, 'Session chk_91', { icon: 'service', tone: 'orange', sub: 'status: incomplete', ...o });

const hearth = (o = {}) =>
  box(700, 218, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

const clearSettle = (o = {}) =>
  box(700, 86, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'PSP · Acquirer', ...o });

export default {
  id: 'checkout-state-machine',
  title: 'The Checkout State Machine & Error Severities',
  summary: 'Driving dev.ucp.shopping.checkout across 6 states, 4 error severities, warnings, and order placement.',
  minutes: 12,
  level: 'beginner',
  metrics: [
    { key: 'status', label: 'Status' },
    { key: 'errs', label: 'Blocking errors', better: 'lower' },
    { key: 'esc', label: 'Escalations' },
    { key: 'order', label: 'Order state' },
  ],
  legend: ['ucp', 'token', 'sig', 'fail'],
  goals: [
    { text: 'How POST /checkout-sessions initializes a checkout session as incomplete', step: 1 },
    { text: 'How recoverable errors use JSONPath paths to guide in-band PUT fixes', step: 2 },
    { text: 'Why requires_buyer_input and requires_buyer_review trigger requires_escalation', step: 4 },
    { text: 'How non-blocking info and disclosure warnings surface without halting', step: 5 },
    { text: 'How complete_in_progress handles async clearing safely before completed', step: 8 },
    { text: 'When canceled status and unrecoverable errors terminate a session', step: 10 },
  ],
  quiz: [
    {
      q: 'Compass sends <code>PUT /checkout-sessions/chk_91</code> to fix a phone typo and receives <code>status: "requires_escalation"</code> with <code>severity: "requires_buyer_input"</code> and a <code>continue_url</code>. What should Compass do next?',
      options: [
        'Retry PUT /checkout-sessions/chk_91 with a fresh Idempotency-Key until status flips to ready_for_complete',
        'Resolve any remaining recoverable errors first, then hand Maya off via continue_url or Embedded Protocol',
        'Ignore the escalation message and call POST /checkout-sessions/{id}/complete immediately',
        'Send POST /checkout-sessions/{id}/cancel because requires_buyer_input means the session has expired',
      ],
      answer: 1,
      why: 'Errors with <code>requires_buyer_input</code> need data the Business API cannot collect programmatically. Retrying <code>PUT</code> loops endlessly, so Compass resolves any <code>recoverable</code> fields first and hands off via <code>continue_url</code> or Embedded Protocol.',
    },
    {
      q: 'In <code>chk_91</code>, Hearth &amp; Roam populates all buyer and shipping fields, yet returns <code>status: "requires_escalation"</code> with <code>code: "high_value_order"</code> and <code>severity: "requires_buyer_review"</code>. How does this differ from <code>requires_buyer_input</code>?',
      options: [
        'The checkout has all required data, but policy or regulatory rules require Maya’s explicit review before order placement',
        'The Business database dropped chk_91, so Compass must open a brand-new checkout session with cart_id',
        'Compass omitted a required JSON field and must inspect path to fix it via PUT /checkout-sessions/chk_91',
        'ClearSettle already captured the 8300 cents and is waiting for Compass to poll GET for order.id',
      ],
      answer: 0,
      why: 'Both <code>requires_*</code> severities trigger <code>requires_escalation</code> and hand off via <code>continue_url</code>. Unlike <code>requires_buyer_input</code> (missing non-API data), <code>requires_buyer_review</code> means the payload is complete but policy, entitlement, or compliance rules require buyer confirmation.',
    },
    {
      q: 'While <code>chk_91</code> is <code>ready_for_complete</code>, Hearth &amp; Roam returns a warning on <code>$.line_items[1]</code> with <code>presentation: "disclosure"</code> and an <code>image_url</code>. Compass’s chat surface only shows dismissible toast banners. What must Compass do?',
      options: [
        'Downgrade the disclosure warning to a dismissible toast banner and place the order immediately',
        'Wait for status to leave ready_for_complete because disclosure warnings block checkout completion',
        'Escalate to Hearth &amp; Roam’s merchant UI via continue_url instead of hiding or collapsing the disclosure',
        'Strip image_url from the warning and convert the message to type: "info" before calling complete',
      ],
      answer: 2,
      why: 'Warnings never block <code>ready_for_complete</code>, but <code>presentation: "disclosure"</code> requires persistent display near <code>path</code> with <code>image_url</code> rendered. If a Platform cannot honor that contract, it must escalate via <code>continue_url</code> rather than downgrading to a dismissible notice.',
    },
    {
      q: 'Compass calls <code>POST /checkout-sessions/{id}/complete</code> with Maya’s payment instrument and gets <code>status: "complete_in_progress"</code> with no <code>order</code> object. Ten seconds later, Maya updates her shipping note. What should Compass do?',
      options: [
        'Send PUT /checkout-sessions/chk_91 with the new note so Hearth &amp; Roam updates the pending order',
        'Resubmit POST /checkout-sessions/{id}/complete with a fresh Idempotency-Key to hurry ClearSettle',
        'Assume completion failed silently and immediately call POST /checkout-sessions/{id}/cancel',
        'Do not call PUT or new complete; poll GET /checkout-sessions/chk_91 with bounded backoff until expires_at',
      ],
      answer: 3,
      why: 'During <code>complete_in_progress</code>, completion is already accepted: <code>order</code> must be omitted and <code>PUT</code> is forbidden (the server leaves state unchanged with a <code>recoverable</code> error). Compass polls <code>GET</code> with bounded backoff up to <code>expires_at</code> rather than cancelling or re-completing.',
    },
    {
      q: 'Maya asks Compass to create a checkout for a seasonal coffee bag that just sold out completely. Hearth &amp; Roam returns HTTP 200 with <code>ucp.status: "error"</code> and <code>severity: "unrecoverable"</code>. What happened?',
      options: [
        'Hearth &amp; Roam created chk_91 in incomplete status and is waiting for PUT to swap the sold-out item',
        'No valid checkout resource exists to update, so Compass must start a fresh session or follow continue_url',
        'The 6-hour expires_at clock paused until Compass supplies a new payment instrument token',
        'The warning presentation defaulted to notice, hiding the out-of-stock message from Maya',
      ],
      answer: 1,
      why: 'An <code>unrecoverable</code> error means no usable checkout resource exists to mutate (for example, all items failed on creation or the session expired). Compass cannot fix it with <code>PUT</code> and must either create a new session with valid inputs or hand off via <code>continue_url</code>.',
    },
  ],
  steps: [
    {
      short: 'Init chk_91',
      chapter: 'setup',
      title: 'POST /checkout-sessions creates chk_91 as incomplete',
      body: [
        'Maya asks Compass to buy her Hearth &amp; Roam pour-over kettle (<code>6500</code> cents) and <code>250 g</code> of whole-bean coffee (<code>1800</code> cents).',
        'Compass calls <code>POST /checkout-sessions</code> under <code>dev.ucp.shopping.checkout</code> (either directly or via <code>cart_id</code>). Hearth &amp; Roam replies <code>HTTP 201</code> with <span class="term">checkout session</span> <code>chk_91</code>: the Business-owned transactional resource tracking items, totals, and server-authoritative status.',
        'The response carries <code>totals[]</code> (<code>8300</code> cents subtotal), mandatory legal <code>links[]</code>, <code>ucp.payment_handlers</code>, and initial <code>status: "incomplete"</code> across the 6 states.',
      ],
      callout: {
        kind: 'insight',
        text: 'The Business owns and sets <code>status</code> across all 6 checkout states; Platforms read <code>status</code> and <code>messages[]</code> to decide the next call.',
      },
      metrics: { status: 'incomplete', errs: 0, esc: 0, order: 'none' },
      scene: scene(
        {
          maya: maya({ sub: 'kettle + beans' }),
          compass: compass({ sub: 'creates chk_91' }),
          session: session({
            sub: 'status: incomplete',
            tags: [tag('8300c', 'orange'), tag('TTL 6h', 'slate')],
          }),
          hearth: hearth({ sub: 'HTTP 201 · chk_91' }),
          initPanel: panel(400, 398, 'POST /checkout-sessions -> 201', [
            '+ id: "chk_91" (201 Created)',
            '+ status: "incomplete"',
            '+ totals: 8300c (kettle + beans)',
            '+ links[]: tos, privacy_policy',
            '+ ucp.payment_handlers: [card]',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'buy gear', fromSide: 'b', toSide: 't', tone: 'slate' }),
          create: link('compass', 'session', { label: 'POST create', tone: 'blue' }),
          bizInit: link('session', 'hearth', { label: '201 chk_91', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'create', 'bizInit'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Recoverable',
      chapter: 'technique',
      title: 'incomplete + recoverable errors guide in-band PUT fixes',
      body: [
        'Hearth &amp; Roam checks buyer fields and sees Maya’s phone number is missing. It keeps <code>status: "incomplete"</code> with <code>1</code> blocking error in <code>messages[]</code>.',
        'That error carries <code>severity: "<span class="term">recoverable</span>"</code>, meaning Compass can resolve the condition in-band via API updates or Actions without leaving the Platform.',
        'An RFC 9535 JSONPath <code>path</code> (<code>$.buyer.phone_number</code>, or a shipping option path) pinpoints the broken field. Compass fixes it via full-replacement <code>PUT /checkout-sessions/chk_91</code>.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>PUT /checkout-sessions/chk_91</code> replaces the entire resource: Compass must resend existing <code>line_items[]</code> and <code>buyer</code> fields alongside the fix.',
      },
      changes: [
        '+ messages[0] recoverable error panel',
        '− POST /checkout-sessions -> 201 panel',
        '~ Session chk_91 adds recoverable tag',
        '~ Blocking errors 0 → 1',
      ],
      metrics: { status: 'incomplete', errs: { v: 1, tone: 'warn' }, esc: 0, order: 'none' },
      scene: scene(
        {
          maya: maya({ sub: 'adds phone number' }),
          compass: compass({ sub: 'sends PUT fix' }),
          session: session({
            tone: 'amber',
            sub: 'status: incomplete',
            tags: [tag('1 recoverable', 'amber'), tag('PUT fixes', 'blue')],
          }),
          hearth: hearth({ sub: 'validates buyer' }),
          msgPanel: panel(400, 398, 'messages[0] recoverable error', [
            '! status: "incomplete"',
            '! severity: "recoverable"',
            '! path: "$.buyer.phone_number"',
            '+ fix: PUT .../chk_91 (full body)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'gives phone', fromSide: 'b', toSide: 't', tone: 'slate' }),
          putFix: link('compass', 'session', { label: 'PUT phone', tone: 'blue' }),
          chkValid: link('session', 'hearth', { label: 'revalidates', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'putFix', 'chkValid'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Retry loop',
      chapter: 'problem',
      title: 'Blind PUT retries on requires_buyer_input loop forever',
      body: [
        'Next, Maya’s kettle needs custom laser engraving text, an input Hearth &amp; Roam’s API schema cannot collect programmatically.',
        'Hearth &amp; Roam sets <code>status</code> to <span class="term">requires_escalation</span>, the state signaling that checkout needs buyer interaction via <code>continue_url</code> before it can proceed.',
        'The response includes <code>1</code> escalation and <code>1</code> blocking error with <code>severity: "requires_buyer_input"</code>. If Compass ignores <code>severity</code> and keeps calling <code>PUT</code> blindly, it traps Maya in an endless retry loop.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never auto-retry <code>PUT</code> when <code>severity</code> is <code>requires_buyer_input</code>: no API payload change can satisfy a non-API requirement.',
      },
      changes: [
        '+ Blind PUT escalation loop panel',
        '− messages[0] recoverable error panel',
        '~ Session chk_91 highlights escalation loop',
        '~ Status incomplete → requires_escalation',
        '~ Escalations 0 → 1',
      ],
      metrics: {
        status: { v: 'requires_escalation', tone: 'bad' },
        errs: { v: 1, tone: 'bad' },
        esc: { v: 1, tone: 'bad' },
        order: 'none',
      },
      scene: scene(
        {
          maya: maya({ sub: 'wants engraving' }),
          compass: compass({ sub: 'blind PUT loop', state: 'hot', tags: [tag('ignores severity', 'red')] }),
          session: session({
            tone: 'red',
            state: 'hot',
            sub: 'status: requires_escalation',
            tags: [tag('requires_buyer_input', 'red')],
          }),
          hearth: hearth({ sub: 'needs custom text' }),
          loopPanel: panel(400, 398, 'Blind PUT escalation loop', [
            '! severity: "requires_buyer_input"',
            '! status: "requires_escalation"',
            '+ continue_url: https://...',
            '! blind PUT retries loop forever',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'stalled', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'slate' }),
          badPut: link('compass', 'session', { label: 'blind PUT xN', fromShift: -14, toShift: -14, tone: 'blue' }),
          loopErr: link('session', 'compass', { label: 'escalation loop', fromShift: 14, toShift: 14, style: 'fail' }),
          toBiz: link('session', 'hearth', { label: 'custom UX', tone: 'red', heads: 'both' }),
        },
        [
          { path: ['badPut'], kind: 'ucp', rate: 0.8 },
          { path: ['loopErr'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'Escalation',
      chapter: 'solution',
      title: 'requires_buyer_input vs requires_buyer_review in requires_escalation',
      body: [
        'Compass stops blind retries by partitioning errors by <code>severity</code>: clear any in-band <code>recoverable</code> errors first, leaving <code>0</code> blocking API errors, then hand off escalations.',
        'UCP defines two escalation severities. <code>requires_buyer_input</code> means checkout lacks non-API data like engraving, while <code>requires_buyer_review</code> means all data exists yet policy or compliance rules require Maya’s sign-off.',
        'Compass opens Hearth &amp; Roam’s <code>continue_url</code> in a browser tab or Embedded Protocol frame (<code>ec.ready</code> → <code>ec.complete</code>) so Maya finishes the custom step.',
      ],
      callout: {
        kind: 'insight',
        text: 'Businesses MUST include <code>continue_url</code> and at least one <code>requires_buyer_input</code> or <code>requires_buyer_review</code> message whenever returning <code>requires_escalation</code>.',
      },
      changes: [
        '+ continue_url / EP node & Two escalation severities panel',
        '− Blind PUT escalation loop panel',
        '~ Compass switches from blind PUT to handoff',
        '~ Blocking errors 1 → 0',
      ],
      metrics: {
        status: { v: 'requires_escalation', tone: 'warn' },
        errs: { v: 0, tone: 'good' },
        esc: 1,
        order: 'none',
      },
      scene: scene(
        {
          maya: maya({ sub: 'types engraving' }),
          compass: compass({ sub: 'opens handoff' }),
          handoff: box(398, 86, 'continue_url / EP', {
            icon: 'connector',
            tone: 'teal',
            sub: 'ec.ready -> ec.complete',
          }),
          session: session({
            tone: 'amber',
            sub: 'status: requires_escalation',
            tags: [tag('input | review', 'amber')],
          }),
          hearth: hearth({ sub: 'collects & approves' }),
          escPanel: panel(400, 398, 'Two escalation severities', [
            '> requires_buyer_input: missing UI',
            '> requires_buyer_review: policy ok',
            '+ handoff: continue_url or EP',
            '+ EP: ec.ready -> ec.complete',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'completes UI', fromSide: 'b', toSide: 't', tone: 'slate' }),
          openEp: link('compass', 'handoff', { label: 'continue_url', fromSide: 'r', toSide: 'l', tone: 'teal' }),
          syncSess: link('handoff', 'session', { label: 'updates chk_91', fromSide: 'b', toSide: 't', tone: 'teal', heads: 'both' }),
          bizSync: link('session', 'hearth', { label: 'saved on MoR', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'openEp', 'syncSess', 'bizSync'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 }],
      ),
    },
    {
      short: 'Warnings',
      chapter: 'technique',
      title: 'Non-blocking info and disclosure warnings surface without halting',
      body: [
        'With engraving saved, Maya’s escalation clears (<code>0</code> escalations) and Hearth &amp; Roam returns <code>chk_91</code> as <code>incomplete</code> while awaiting her payment instrument.',
        'Alongside errors, <code>messages[]</code> carries non-blocking <code>type: "info"</code> notes (like free shipping) and <code>type: "warning"</code> alerts with a <code>presentation</code> contract.',
        'Default <code>notice</code> warnings may sit in dismissible banners, whereas <code>presentation: "disclosure"</code> (safety or allergen text) must stay pinned near <code>path</code> with <code>image_url</code> rendered. Warnings never block <code>ready_for_complete</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'If Compass cannot render a <code>disclosure</code> warning persistently near its <code>path</code>, it must escalate via <code>continue_url</code> instead of downgrading it to a dismissible toast.',
      },
      changes: [
        '+ Non-blocking messages[] panel',
        '− continue_url / EP & Two escalation severities panel',
        '~ Session chk_91 moves to incomplete with warnings',
        '~ Status requires_escalation → incomplete',
        '~ Escalations 1 → 0',
      ],
      metrics: {
        status: 'incomplete',
        errs: 0,
        esc: { v: 0, tone: 'good' },
        order: 'none',
      },
      scene: scene(
        {
          maya: maya({ sub: 'sees disclosure' }),
          compass: compass({ sub: 'pins disclosures' }),
          session: session({
            tone: 'teal',
            sub: 'incomplete · warnings',
            tags: [tag('disclosure pinned', 'amber')],
          }),
          hearth: hearth({ sub: 'info + warn' }),
          warnPanel: panel(400, 398, 'Non-blocking messages[]', [
            '+ info: free_shipping (note)',
            '+ warning notice: may dismiss',
            '! disclosure: pinned near path',
            '+ never blocks ready_for_complete',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'reads terms', fromSide: 'b', toSide: 't', tone: 'slate' }),
          getMsg: link('compass', 'session', { label: 'GET / PUT', tone: 'blue' }),
          bizMsg: link('session', 'hearth', { label: 'info + warn', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'getMsg', 'bizMsg'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 }],
      ),
    },
    {
      short: 'Ready',
      chapter: 'solution',
      title: 'ready_for_complete unlocks programmatic order placement',
      body: [
        'Compass submits the final <code>PUT</code> with Maya’s selected delivery and billing details, leaving <code>0</code> blocking errors, <code>0</code> escalations, and no outstanding Actions.',
        'Hearth &amp; Roam advances <code>chk_91</code> to <code>status: "ready_for_complete"</code>, signaling that every business rule is satisfied and Compass can finalize programmatically.',
        'A <code>continue_url</code> may still appear for optional web recovery, but it no longer blocks completion. Compass can now call <code>POST /checkout-sessions/{id}/complete</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Always check <code>status === "ready_for_complete"</code> and verify displayed <code>totals[]</code> before invoking completion.',
      },
      changes: [
        '+ ready_for_complete contract panel',
        '− Non-blocking messages[] panel',
        '~ Session chk_91 turns green as ready_for_complete',
        '~ Status incomplete → ready_for_complete',
      ],
      metrics: {
        status: { v: 'ready_for_complete', tone: 'good' },
        errs: 0,
        esc: 0,
        order: 'none',
      },
      scene: scene(
        {
          maya: maya({ sub: 'ready to pay' }),
          compass: compass({ sub: '0 errors · ready' }),
          session: session({
            tone: 'green',
            sub: 'status: ready_for_complete',
            tags: [tag('0 blocking errs', 'green'), tag('0 Actions', 'green')],
          }),
          hearth: hearth({ sub: 'ready for POST' }),
          readyPanel: panel(400, 398, 'ready_for_complete contract', [
            '+ status: "ready_for_complete"',
            '+ 0 blocking errors & 0 Actions',
            '+ continue_url: optional fallback',
            '+ POST .../complete now allowed',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'tap Pay', fromSide: 'b', toSide: 't', tone: 'slate' }),
          chkReady: link('compass', 'session', { label: 'status ready', tone: 'green' }),
          bizReady: link('session', 'hearth', { label: 'rules met', tone: 'green', heads: 'both' }),
        },
        [{ path: ['ask', 'chkReady', 'bizReady'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Early POST',
      chapter: 'problem',
      title: 'Calling /complete before ready_for_complete is rejected cleanly',
      body: [
        'What happens if a buggy Platform skips checking <code>status</code> and calls <code>POST /checkout-sessions/{id}/complete</code> while a session is still <code>incomplete</code> or holds a pending Action?',
        'Hearth &amp; Roam enforces state progression server-side: it refuses to place an order, leaves <code>order</code> unset (<code>none</code>), and keeps <code>status: "incomplete"</code>.',
        'The response includes <code>1</code> blocking error with <code>severity: "recoverable"</code> pointing via <code>path</code> to the missing field or outstanding Action. Platforms must resolve it before retrying completion.',
      ],
      callout: {
        kind: 'warn',
        text: 'A rejected early completion does not lock the session: after fixing the <code>recoverable</code> blocker, a new completion attempt uses a fresh <code>Idempotency-Key</code>.',
      },
      changes: [
        '+ Complete Gate & Premature POST /complete rejected panel',
        '− ready_for_complete contract panel',
        '~ Session chk_91 drops back to incomplete counterexample',
        '~ Status ready_for_complete → incomplete',
        '~ Blocking errors 0 → 1',
      ],
      metrics: {
        status: { v: 'incomplete', tone: 'bad' },
        errs: { v: 1, tone: 'bad' },
        esc: 0,
        order: 'none',
      },
      scene: scene(
        {
          maya: maya({ sub: 'waits safely' }),
          compass: compass({ sub: 'premature POST' }),
          completeGate: box(398, 86, 'Complete Gate', {
            icon: 'shield',
            tone: 'red',
            state: 'hot',
            sub: 'requires ready_for_complete',
          }),
          session: session({
            tone: 'amber',
            sub: 'status: incomplete',
            tags: [tag('1 recoverable', 'red')],
          }),
          hearth: hearth({ sub: 'no order created' }),
          earlyPanel: panel(400, 398, 'Premature POST /complete rejected', [
            '! status was "incomplete"',
            '! POST .../complete rejected',
            '! order: none (not placed)',
            '+ severity: "recoverable" -> PUT',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'buggy client', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'slate' }),
          earlyReq: link('compass', 'completeGate', { label: 'POST /complete', fromShift: -12, toShift: -12, mid: 0.25, labelAt: 0.78, tone: 'blue' }),
          earlyFail: link('completeGate', 'compass', { label: 'recoverable err', fromShift: 14, toShift: 14, mid: 0.25, labelAt: 0.78, style: 'fail' }),
          checkState: link('completeGate', 'session', { label: 'checks status', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'red' }),
          stayIncomp: link('session', 'hearth', { label: 'unchanged', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['earlyReq'], kind: 'ucp', rate: 0.7 },
          { path: ['earlyFail'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'In progress',
      chapter: 'technique',
      title: 'complete_in_progress handles async clearing safely before completed',
      body: [
        'Once <code>chk_91</code> returns to <code>ready_for_complete</code>, Compass sends <code>POST /checkout-sessions/{id}/complete</code> carrying Maya’s <code>payment</code> token, a fresh <code>Idempotency-Key</code>, and a <code>Request-Id</code>.',
        'ClearSettle clears Maya’s <code>8300</code>-cent bank authorization asynchronously. Hearth &amp; Roam accepts the request, returning <code>status: "complete_in_progress"</code> with <code>0</code> blocking errors and no <code>order</code> field.',
        'While processing, <code>PUT</code> updates are forbidden and Compass must not fire new completions. Instead, it polls <code>GET /checkout-sessions/chk_91</code> with bounded backoff up to <code>expires_at</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Only if a dropped response leaves Compass unsure whether <code>complete</code> landed may it replay the identical body with the exact same <code>Idempotency-Key</code>.',
      },
      changes: [
        '+ ClearSettle PSP & Accepted complete_in_progress panel',
        '− Complete Gate & Premature POST /complete rejected panel',
        '~ Session chk_91 moves to complete_in_progress',
        '~ Status incomplete → complete_in_progress',
        '~ Blocking errors 1 → 0',
        '~ Order state none → pending',
      ],
      metrics: {
        status: { v: 'complete_in_progress', tone: 'warn' },
        errs: { v: 0, tone: 'good' },
        esc: 0,
        order: { v: 'pending', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'authorizing 8300¢' }),
          compass: compass({ sub: 'polls GET · no PUT' }),
          session: session({
            tone: 'amber',
            sub: 'status: complete_in_progress',
            tags: [tag('PUT locked', 'amber'), tag('order omitted', 'slate')],
          }),
          clearSettle: clearSettle({ sub: 'async clearing · 8300c' }),
          hearth: hearth({ sub: 'awaits PSP' }),
          procPanel: panel(400, 398, 'Accepted complete_in_progress', [
            '> POST .../complete + token',
            '+ Idempotency-Key header set',
            '! status: "complete_in_progress"',
            '# no order; poll GET, forbid PUT',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pays 8300c', fromSide: 'b', toSide: 't', tone: 'slate' }),
          payCall: link('compass', 'session', { label: 'POST + token', tone: 'violet' }),
          toHearth: link('session', 'hearth', { label: 'accepted', tone: 'orange', heads: 'both' }),
          pspAuth: link('hearth', 'clearSettle', { label: 'async settle', fromSide: 't', toSide: 'b', tone: 'green', heads: 'both' }),
        },
        [
          { path: ['ask', 'payCall', 'toHearth'], pattern: ['token', 'sig'], rate: 0.8 },
          { path: ['pspAuth'], kind: 'token', bounce: true, back: 'sig', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Completed',
      chapter: 'solution',
      title: 'completed attaches order.id and permalink_url permanently',
      body: [
        'ClearSettle finishes clearing Maya’s <code>8300</code> cents and notifies Hearth &amp; Roam. On the next <code>GET /checkout-sessions/chk_91</code> poll, <code>status</code> flips to <code>completed</code>.',
        'The response now includes <code>order: { id: "ord_91", permalink_url: "..." }</code> (and optional <code>label</code>), plus confirmation email dispatch from the Business.',
        '<code>completed</code> is terminal and immutable: <code>continue_url</code> is omitted, <code>0</code> Actions remain, and post-purchase events move to <code>dev.ucp.shopping.order</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Order confirmation in <code>order</code> requires <code>id</code> and <code>permalink_url</code> so Compass can link Maya straight to Hearth &amp; Roam’s order page.',
      },
      changes: [
        '+ Terminal completed state panel',
        '− Accepted complete_in_progress panel',
        '~ Session chk_91 turns green as completed',
        '~ Status complete_in_progress → completed',
        '~ Order state pending → ord_91',
      ],
      metrics: {
        status: { v: 'completed', tone: 'good' },
        errs: 0,
        esc: 0,
        order: { v: 'ord_91', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'order confirmed' }),
          compass: compass({ sub: 'shows order link' }),
          session: session({
            tone: 'green',
            sub: 'status: completed',
            tags: [tag('order.id: ord_91', 'green'), tag('immutable', 'green')],
          }),
          clearSettle: clearSettle({ sub: '8300c settled' }),
          hearth: hearth({ sub: 'ord_91 · saved' }),
          donePanel: panel(400, 398, 'Terminal completed state', [
            '+ status: "completed"',
            '+ order.id: "ord_91"',
            '+ order.permalink_url: https://...',
            '+ session immutable; 0 Actions',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'gets receipt', fromSide: 'b', toSide: 't', tone: 'slate' }),
          pollOk: link('compass', 'session', { label: 'GET completed', tone: 'green', heads: 'both' }),
          bizDone: link('session', 'hearth', { label: 'ord_91 saved', tone: 'green', heads: 'both' }),
          settled: link('hearth', 'clearSettle', { label: '8300c cleared', fromSide: 't', toSide: 'b', tone: 'green' }),
        },
        [
          { path: ['settled'], kind: 'token', rate: 0.7 },
          { path: ['-bizDone', '-pollOk'], kind: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Canceled',
      chapter: 'problem',
      title: 'canceled status and unrecoverable errors terminate a session',
      body: [
        'Checkouts can also terminate without an order. Calling <code>POST /checkout-sessions/{id}/cancel</code> from any non-terminal state, or letting the 6-hour <code>expires_at</code> TTL lapse, produces terminal <code>status: "canceled"</code>.',
        'When all items sell out on creation or <code>chk_91</code> no longer exists, Hearth &amp; Roam returns <code>HTTP 200</code> with <code>ucp.status: "error"</code> and no checkout.',
        'Those error messages carry <code>severity: "<span class="term">unrecoverable</span>"</code>, meaning no valid resource exists to mutate. Compass must open a fresh session or follow <code>continue_url</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never call <code>POST /cancel</code> while <code>complete_in_progress</code> if a fallback or <code>continue_url</code> handoff can still finish the payment; cancellation races settlement.',
      },
      changes: [
        '+ Terminal stop paths panel',
        '− ClearSettle & Terminal completed state panel',
        '~ Session chk_91 enters canceled / down state',
        '~ Status completed → canceled',
        '~ Blocking errors 0 → 1',
        '~ Order state ord_91 → aborted',
      ],
      metrics: {
        status: { v: 'canceled', tone: 'bad' },
        errs: { v: 1, tone: 'bad' },
        esc: 0,
        order: { v: 'aborted', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'cancels or expired' }),
          compass: compass({ sub: 'starts fresh' }),
          session: session({
            tone: 'red',
            state: 'down',
            sub: 'status: canceled / error',
            tags: [tag('unrecoverable', 'red'), tag('0 order', 'red')],
          }),
          hearth: hearth({ sub: 'session stopped' }),
          cancelPanel: panel(400, 398, 'Terminal stop paths', [
            '! POST .../cancel -> "canceled"',
            '! expires_at (6h TTL) -> canceled',
            '! all OOS -> ucp.status: "error"',
            '! severity: "unrecoverable"',
            '# create a fresh checkout session',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'backs out', fromSide: 'b', toSide: 't', tone: 'slate' }),
          stopCall: link('compass', 'session', { label: 'cancel | expired', style: 'fail' }),
          stopBiz: link('session', 'hearth', { label: 'aborted', style: 'fail', heads: 'both' }),
        },
        [{ path: ['stopCall', 'stopBiz'], kind: 'fail', rate: 0.9 }],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Server-authoritative states stop silent bugs at client router cost',
      body: [
        'Making the Business the sole authority over the 6 checkout statuses prevents silent half-placed orders, stale price totals, and unverified purchases.',
        'The trade-off sits on Platforms like Compass: clients cannot treat checkout as simple CRUD. Compass must run a severity router distinguishing <code>recoverable</code> updates from <code>continue_url</code> escalations.',
        'Platforms must also honor <code>disclosure</code> warning rules, persist <code>Idempotency-Key</code> values per write, forbid <code>PUT</code> during <code>complete_in_progress</code>, and bound <code>GET</code> polls by <code>expires_at</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Putting state rules on the Business lets thousands of Platforms share one reliable checkout contract without duplicating tax or compliance logic.',
      },
      changes: [
        '+ Severity Router, ClearSettle & State-machine engineering trade-offs panel',
        '− Terminal stop paths panel',
        '~ Session chk_91 returns as server-authoritative',
        '~ Status canceled → ready_for_complete',
        '~ Blocking errors 1 → 0',
        '~ Order state aborted → pending',
      ],
      metrics: {
        status: 'ready_for_complete',
        errs: { v: 0, tone: 'good' },
        esc: 0,
        order: 'pending',
      },
      scene: scene(
        {
          maya: maya({ sub: 'consistent UX' }),
          compass: compass({ sub: 'severity router' }),
          guard: box(398, 86, 'Severity Router', {
            icon: 'shield',
            tone: 'amber',
            sub: 'in-band vs continue_url',
          }),
          session: session({
            tone: 'teal',
            sub: 'server-authoritative',
            tags: [tag('no half-orders', 'green')],
          }),
          clearSettle: clearSettle({ sub: 'async PSP · poll' }),
          hearth: hearth({ sub: 'Idempotency-Key' }),
          tradePanel: panel(400, 398, 'State-machine trade-offs', [
            '+ no silent half-placed orders',
            '+ isolates bespoke UI & reviews',
            '! Platform needs severity router',
            '! bounded GET poll to expires_at',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'interacts', fromSide: 'b', toSide: 't', tone: 'slate' }),
          route: link('compass', 'guard', { label: 'checks severity', fromSide: 'r', toSide: 'l', tone: 'amber' }),
          guardSess: link('guard', 'session', { label: 'PUT | handoff | GET', fromSide: 'b', toSide: 't', tone: 'blue', heads: 'both' }),
          bizAuth: link('session', 'hearth', { label: 'sets status', tone: 'orange', heads: 'both' }),
          pspPoll: link('hearth', 'clearSettle', { label: 'async settle', fromSide: 't', toSide: 'b', tone: 'green', heads: 'both' }),
        },
        [
          { path: ['route', 'guardSess', 'bizAuth'], pattern: ['ucp', 'sig'], bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['pspPoll'], kind: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: the 6-state checkout machine and 4 error severities',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Six server-authoritative states:</b> Checkout progresses through <code>incomplete</code>, <code>requires_escalation</code>, <code>ready_for_complete</code>, <code>complete_in_progress</code>, <code>completed</code>, and <code>canceled</code>.</li>'
          + '<li><b>Recoverable errors:</b> <code>severity: "recoverable"</code> pairs with RFC 9535 JSONPath <code>path</code> so Platforms resolve missing inputs or Actions in-band via full-replacement <code>PUT</code>.</li>'
          + '<li><b>Escalations without loops:</b> Both <code>requires_buyer_input</code> and <code>requires_buyer_review</code> drive <code>requires_escalation</code> + <code>continue_url</code> (or Embedded Protocol) rather than API retries.</li>'
          + '<li><b>Warnings &amp; completion:</b> Non-blocking <code>info</code> and <code>disclosure</code> warnings never block <code>ready_for_complete</code>; <code>complete_in_progress</code> forbids <code>PUT</code> and polls <code>GET</code> until <code>completed</code> attaches <code>order</code>.</li>'
          + '<li><b>Terminal stops:</b> <code>POST /cancel</code> and <code>expires_at</code> yield <code>canceled</code>, while <code>unrecoverable</code> errors return <code>ucp.status: "error"</code> requiring a fresh session.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Fulfillment: Shipping, BOPIS &amp; Multi-Group Delivery</b>. Adding delivery methods, destinations, fulfillment groups, and store pickup onto checkout.',
      },
      changes: [
        '+ v2026-08-25 checkout checklist panel',
        '− Severity Router, ClearSettle & State-machine trade-offs panel',
        '~ Session chk_91 summarizes 6 states and 4 severities',
        '~ Status ready_for_complete → completed',
        '~ Order state pending → ord_91',
      ],
      metrics: {
        status: { v: 'completed', tone: 'good' },
        errs: { v: 0, tone: 'good' },
        esc: 0,
        order: { v: 'ord_91', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'ord_91 placed' }),
          compass: compass({ sub: 'severity router' }),
          session: session({
            tone: 'green',
            sub: '6 states · 4 severities',
            tags: [tag('v2026-08-25', 'green'), tag('ord_91', 'green')],
          }),
          hearth: hearth({ sub: 'MoR · authoritative' }),
          recapPanel: panel(400, 398, 'v2026-08-25 checkout checklist', [
            '+ 6 statuses: incomplete -> done',
            '+ recoverable: fix via PUT/Action',
            '+ requires_*: continue_url / EP',
            '+ disclosure: pin near path',
            '+ unrecoverable: new session',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'checkout', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toSess: link('compass', 'session', { label: 'PUT | GET | pay', tone: 'blue', heads: 'both' }),
          toHearth: link('session', 'hearth', { label: 'status + order', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'toSess', 'toHearth'], pattern: ['ucp', 'token', 'sig'], bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
  ],
};
