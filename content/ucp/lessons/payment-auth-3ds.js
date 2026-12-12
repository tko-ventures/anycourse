import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), VaultPay (Credential Provider),
// Hearth & Roam (Business / MoR), ClearSettle (PSP), and Issuer ACS (3DS Bank Auth).
const maya = (o = {}) =>
  box(96, 66, 'Maya', { icon: 'user', tone: 'slate', sub: 'EU card · $240', ...o });

const compass = (o = {}) =>
  box(96, 232, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const vaultpay = (o = {}) =>
  box(96, 360, 'VaultPay', { icon: 'key', tone: 'violet', sub: 'CP · EU debit', ...o });

const issuerAcs = (o = {}) =>
  box(636, 66, 'Issuer ACS', { icon: 'shield', tone: 'amber', sub: 'EU bank · 3DS2', ...o });

const hearth = (o = {}) =>
  box(696, 232, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

const clearsettle = (o = {}) =>
  box(696, 352, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'PSP · 3DS Server', ...o });

export default {
  id: 'payment-auth-3ds',
  title: 'Payment Authentication (3DS2 / SCA) via Actions',
  summary: 'Handling PSD2 3DS2 device data collection and interactive challenges in UCP via actions{} and Embedded RPC.',
  minutes: 11,
  level: 'intermediate',
  checks: {
    // Steps 1 and 11 name the 37-char capability ID `dev.ucp.common.payment.authentication`.
    ignore: ['long-text@step 1', 'long-text@step 11'],
  },
  metrics: [
    { key: 'sca', label: 'SCA compliance' },
    { key: 'stage', label: 'Challenge stage' },
    { key: 'fraudPct', label: 'Fraud risk', unit: '%', better: 'lower' },
    { key: 'status', label: 'Checkout status' },
  ],
  legend: ['token', 'ucp', 'sig', 'fail'],
  goals: [
    { text: 'Why headless tokens fail Strong Customer Authentication without 3D Secure', step: 2 },
    { text: 'How actions{} emits Device Data Collection before payment authorization', step: 3 },
    { text: 'How hidden surfaces run action.ready and action.done before completion', step: 4 },
    { text: 'How ...payment.three_ds_challenge handles step-up verification with continue_url fallback', step: 5 },
    { text: 'How action.done and bounded GET polling confirm completed orders', step: 7 },
    { text: 'How buyer dismissal and bank payment_failed recover back to incomplete', step: 9 },
  ],
  quiz: [
    {
      q: 'Maya finishes entering her bank OTP inside the mounted 3DS frame, and Compass receives <code>{"jsonrpc": "2.0", "method": "action.done", "params": {"id": "3ds-1"}}</code>. What must Compass do next?',
      options: [
        'Mark chk_240 completed locally and display Maya’s Hearth & Roam receipt immediately',
        'Keep the modal open and send a fresh POST /checkout-sessions/chk_240/complete call',
        'Unmount the frame, ignore duplicates, and poll GET chk_240 with bounded backoff',
        'Send an ec.complete RPC call back to the iframe so ClearSettle settles the $240 charge',
      ],
      answer: 2,
      why: '<code>action.done</code> is only an advisory surface signal, never proof that authentication or payment succeeded. Compass unmounts the frame and polls <code>GET /checkout-sessions/chk_240</code> with bounded backoff (max 30 seconds, capped by <code>expires_at</code>) until Hearth &amp; Roam updates state.',
    },
    {
      q: 'Midway through Maya’s <code>3ds-1</code> prompt (while <code>chk_240</code> is <code>complete_in_progress</code>), she taps Close on Compass’s modal container. Compass’s single <code>GET</code> poll still lists <code>3ds-1</code> in <code>actions</code>. What should Compass do?',
      options: [
        'Never remount 3ds-1; follow continue_url fallback or check GET before any Cancel call',
        'Reopen the exact same 3ds-1 URL in a fresh iframe so Maya can retry her bank OTP',
        'Send PUT /checkout-sessions/chk_240 immediately to switch Maya to a backup VaultPay card',
        'Submit action.error with payment_failed directly to Hearth &amp; Roam over REST',
      ],
      answer: 0,
      why: 'Every Action occurrence is strictly single-use: Compass must never remount <code>3ds-1</code> after dismissal, timeout, or <code>action.error</code>. Since <code>PUT</code> is forbidden during <code>complete_in_progress</code>, Compass hands off via <code>continue_url</code> instead of looping or rushing to cancel.',
    },
    {
      q: 'Hearth &amp; Roam wants Compass to run hidden Device Data Collection right after Maya selects her EU card, before payment completion begins. Which design fits UCP <code>v2026-08-25</code>?',
      options: [
        'Attach raw threeDSMethodData and ACS form fields directly onto payment.instruments[0]',
        'Return status: "requires_escalation" with an ec.ready Embedded Checkout frame for telemetry',
        'Reuse the same ddc-1 ID later to render Maya’s visible bank OTP challenge in that iframe',
        'Emit ...payment.device_data_collection in actions{} with payment_instrument_id and url',
      ],
      answer: 3,
      why: 'UCP keeps EMVCo payloads inside the provider- or Business-operated <code>config.url</code> surface rather than checkout JSON, and uses <code>action.ready</code> instead of <code>ec.ready</code>. Hidden DDC must also never become visible under the same ID: challenges use the distinct <code>...payment.three_ds_challenge</code> type with a new <code>id</code>.',
    },
    {
      q: 'ClearSettle declines Maya’s 3DS attempt after bad OTP entries, returning <code>chk_240</code> to <code>incomplete</code> with <code>payment_failed</code>. Separately, a rogue redirect fires <code>action.ready</code> from an unlisted origin. How must Compass respond to both?',
      options: [
        'Honor action.ready if version matches "2026-08-25", and cancel chk_240 permanently',
        'Drop the untrusted origin with no reply, and swap to card 2 via PUT in incomplete',
        'Reply with a JSON-RPC error to the rogue origin and retry 3ds-1 with POST /complete',
        'Keep 3ds-1 active across instruments so the next card inherits prior authentication state',
      ],
      answer: 1,
      why: 'An untrusted source or origin in <code>action.ready</code> receives no JSON-RPC reply (and strict <code>frame-src</code> CSP blocks cross-origin redirects). Meanwhile, returning to <code>incomplete</code> with a <code>recoverable</code> error unlocks <code>PUT</code> so Compass can submit another instrument, superseding <code>3ds-1</code>.',
    },
  ],
  steps: [
    {
      short: 'Negotiate',
      chapter: 'setup',
      title: 'Checkout negotiates payment authentication for Maya’s $240 EU order',
      body: [
        'Maya uses Compass to buy a <code>$240</code> (<code>24000</code> cents) espresso grinder and beans from Hearth &amp; Roam with her European debit card in VaultPay.',
        'European PSD2 rules mandate <span class="term">Strong Customer Authentication</span> (SCA): multi-factor payer verification on remote card payments above €30.',
        'During profile negotiation, Compass and Hearth &amp; Roam intersect <code>dev.ucp.common.payment.authentication</code> (extending <code>dev.ucp.shopping.checkout</code>). Checkout <code>chk_240</code> includes <code>payment_handlers</code> and treats Maya’s card token as ready to submit.',
      ],
      callout: {
        kind: 'insight',
        text: 'A Business MUST NOT emit payment authentication Actions unless <code>dev.ucp.common.payment.authentication</code> is negotiated in the Checkout.',
      },
      metrics: { sca: 'required', stage: 'negotiated', fraudPct: 8, status: 'ready_for_complete' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ y: 198, sub: 'negotiated auth ext' }),
          vaultpay: vaultpay({ y: 356 }),
          authCap: box(400, 198, 'payment.authentication', {
            icon: 'shield',
            tone: 'teal',
            sub: 'extends checkout',
            tags: [tag('v2026-08-25', 'teal'), tag('EU $240 > €30', 'amber')],
          }),
          hearth: hearth({ y: 198, sub: 'MoR · handler_1' }),
          clearsettle: clearsettle({ y: 356 }),
          setupPanel: panel(400, 412, 'Negotiated capabilities (chk_240)', [
            '+ dev.ucp.shopping.checkout',
            '+ ...payment.authentication',
            '> total: 24000c ($240 EU debit)',
            '# Business MAY now emit actions',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $240', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cardTok: link('vaultpay', 'compass', { label: 'token_cred', fromSide: 't', toSide: 'b', labelAt: 0.35, tone: 'violet' }),
          capNeg: link('compass', 'authCap', { label: 'UCP-Agent', tone: 'blue' }),
          bizNeg: link('authCap', 'hearth', { label: 'intersected', tone: 'orange', heads: 'both' }),
          pspLink: link('hearth', 'clearsettle', { label: 'handler_1', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'green' }),
        },
        [
          { path: ['cardTok'], kind: 'token', rate: 0.7 },
          { path: ['capNeg', 'bizNeg'], kind: 'ucp', bounce: true, back: 'sig', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Headless fail',
      chapter: 'problem',
      title: 'Headless POST /complete without 3D Secure fails Strong Customer Authentication',
      body: [
        'Suppose Compass ignores SCA signals and sends a headless <code>POST /checkout-sessions/chk_240/complete</code> carrying only VaultPay’s <code>token_credential</code>.',
        'ClearSettle submits the authorization with zero <span class="term">3D Secure</span> (3DS2) evidence, the EMVCo card-network protocol carrying browser telemetry and issuer verification proofs.',
        'Maya’s European issuer soft-declines the <code>$240</code> charge for missing SCA proof. Illustrative fraud risk climbs to <code>12%</code>, and Hearth &amp; Roam returns <code>status: "incomplete"</code> with a <code>recoverable</code> <code>payment_failed</code> error.',
      ],
      callout: {
        kind: 'warn',
        text: 'Raw tokens alone cannot satisfy European PSD2 SCA: issuers require either 3DS2 telemetry or an interactive payer check.',
      },
      changes: [
        '+ Issuer ACS, Headless Soft-Decline & Headless 3DS2 gap panel',
        '− payment.authentication & Negotiated capabilities panel',
        '~ SCA compliance required → soft-declined',
        '~ Challenge stage negotiated → none (declined)',
        '~ Fraud risk 8% → 12%',
        '~ Checkout status ready_for_complete → incomplete',
      ],
      metrics: {
        sca: { v: 'soft-declined', tone: 'bad' },
        stage: { v: 'none (declined)', tone: 'bad' },
        fraudPct: { v: 12, tone: 'bad' },
        status: { v: 'incomplete', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'unverified charge' }),
          compass: compass({ y: 204, sub: 'headless /complete' }),
          vaultpay: vaultpay({ y: 344 }),
          headlessFail: box(400, 204, 'Headless Soft-Decline', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'payment_failed · no 3DS2',
            tags: [tag('SCA required', 'red'), tag('recoverable', 'amber')],
          }),
          issuerAcs: issuerAcs({ state: 'down', tone: 'red', sub: 'rejects raw token' }),
          hearth: hearth({ y: 204, sub: 'returns incomplete' }),
          clearsettle: clearsettle({ y: 344, sub: 'no 3DS proof' }),
          failPanel: panel(400, 412, 'Headless 3DS2 gap', [
            '! POST .../complete (token only)',
            '! Issuer ACS: SCA proof missing',
            '! fraud risk: 12% (soft-decline)',
            '> status: "incomplete" (retry)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $240', fromSide: 'b', toSide: 't', tone: 'slate' }),
          cardTok: link('vaultpay', 'compass', { label: 'token', fromSide: 't', toSide: 'b', tone: 'violet' }),
          blindPost: link('compass', 'headlessFail', { label: 'POST /complete', tone: 'blue' }),
          toBiz: link('headlessFail', 'hearth', { label: 'no telemetry', tone: 'orange' }),
          toPsp: link('hearth', 'clearsettle', { label: 'auth $240', fromSide: 'b', toSide: 't', tone: 'green' }),
          acsDeny: link('clearsettle', 'issuerAcs', { label: 'SCA soft-decline', fromSide: 'l', toSide: 'b', toShift: -32, labelAt: 0.26, style: 'fail' }),
        },
        [
          { path: ['cardTok', 'blindPost', 'toBiz'], kind: 'token', rate: 0.75 },
          { path: ['acsDeny'], kind: 'fail', rate: 0.95 },
        ],
      ),
    },
    {
      short: 'actions + DDC',
      chapter: 'solution',
      title: 'Hearth & Roam emits Device Data Collection inside actions{}',
      body: [
        'Instead of inventing bespoke 3DS checkout fields, Hearth &amp; Roam populates response-only <code>actions</code> (<code>ucp_request: "omit"</code>) right after Compass attaches Maya’s EU card.',
        'It emits a <span class="term">Device Data Collection</span> (DDC) Action under reverse-domain key <code>...payment.device_data_collection</code> (<code>id: "ddc-1"</code>). This invisible surface gathers browser telemetry before authorization.',
        'In <code>incomplete</code>, <code>ddc-1</code> blocks reaching <code>ready_for_complete</code> without halting unrelated updates. Any premature <code>POST /complete</code> gets <code>status: "incomplete"</code> with a <code>recoverable</code> error pointing to <code>ddc-1</code>.',
      ],
      callout: {
        kind: 'tip',
        text: '<code>payment_authentication.json</code> requires only <code>payment_instrument_id</code> and <code>url</code> in <code>config</code>. EMVCo payloads stay behind <code>config.url</code>.',
      },
      changes: [
        '+ actions{}: DDC box & Device Data Collection config panel',
        '− Headless Soft-Decline & Headless 3DS2 gap panel',
        '~ Issuer ACS awaits 3DS telemetry',
        '~ SCA compliance soft-declined → DDC pending',
        '~ Challenge stage none (declined) → DDC emitted',
        '~ Fraud risk 12% → 6%',
      ],
      metrics: {
        sca: { v: 'DDC pending', tone: 'warn' },
        stage: 'DDC emitted',
        fraudPct: 6,
        status: 'incomplete',
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ y: 204, sub: 'reads actions{}' }),
          vaultpay: vaultpay({ y: 344, sub: 'instrument_1' }),
          actionsBox: box(400, 204, 'actions{}: DDC', {
            icon: 'layers',
            tone: 'teal',
            sub: '...device_data_collection · ddc-1',
            tags: [tag('response-only', 'teal'), tag('gates ready', 'amber')],
          }),
          issuerAcs: issuerAcs({ x: 696, sub: 'awaits method POST' }),
          hearth: hearth({ y: 204, sub: 'emits ddc-1' }),
          clearsettle: clearsettle({ y: 344, sub: 'hosts DDC URL' }),
          ddcPanel: panel(400, 412, 'Device Data Collection config', [
            '+ ...device_data_collection: ddc-1',
            '> config.payment_instrument_id',
            '> config.url: https://...ddc/123',
            '# no EMVCo blobs in checkout JSON',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'picks card', fromSide: 'b', toSide: 't', tone: 'slate' }),
          instTok: link('vaultpay', 'compass', { label: 'inst_1', fromSide: 't', toSide: 'b', tone: 'violet' }),
          updCall: link('compass', 'actionsBox', { label: 'PUT inst_1', tone: 'blue' }),
          emitDdc: link('hearth', 'actionsBox', { label: 'ddc-1 + msg', tone: 'orange' }),
          pspUrl: link('clearsettle', 'hearth', { label: 'DDC URL', fromSide: 't', toSide: 'b', style: 'dashed', tone: 'green' }),
        },
        [
          { path: ['instTok', 'updCall'], kind: 'token', rate: 0.7 },
          { path: ['emitDdc'], kind: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Hidden DDC',
      chapter: 'technique',
      title: 'Hidden surfaces run action.ready and action.done before completion',
      body: [
        'Compass parses <code>config.url</code> (<code>https</code>, no userinfo), validates its origin against ClearSettle’s policy, installs its <code>postMessage</code> listener, and mounts an invisible iframe.',
        'The hidden surface sends JSON-RPC <code>action.ready</code> (<code>id: "ddc-1"</code>, <code>version: "2026-08-25"</code>), receives <code>{}</code>, and silently posts browser telemetry to the ACS.',
        'Once finished (within EMVCo’s 5-second method window), the frame sends <code>action.done</code> and unmounts. Compass reconciles via <code>GET /checkout-sessions/chk_240</code> until <code>ddc-1</code> clears and status becomes <code>ready_for_complete</code>.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>action.done</code> never reports collection success: Compass reconciles via <code>GET</code> (up to 30s backoff) and never copies device data into Checkout.',
      },
      changes: [
        '+ Hidden DDC Iframe zone, action.ready -> done & Hidden DDC handshake panel',
        '− actions{}: DDC & Device Data Collection config panel',
        '~ SCA compliance DDC pending → DDC done',
        '~ Challenge stage DDC emitted → DDC cleared',
        '~ Fraud risk 6% → 4%',
        '~ Checkout status incomplete → ready_for_complete',
      ],
      metrics: {
        sca: { v: 'DDC done', tone: 'good' },
        stage: 'DDC cleared',
        fraudPct: 4,
        status: { v: 'ready_for_complete', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'sees zero DDC UI' }),
          compass: compass({ sub: 'polls GET chk_240' }),
          vaultpay: vaultpay(),
          ddcZone: zone(380, 134, 292, 144, 'Hidden DDC Iframe', {
            tone: 'teal',
            dashed: true,
            sub: 'invisible · isolated',
          }),
          ddcFrame: box(380, 140, 'action.ready -> done', {
            icon: 'lock',
            tone: 'teal',
            sub: 'id: "ddc-1" · postMessage',
            tags: [tag('result: {}', 'teal'), tag('5s EMV window', 'slate')],
          }),
          issuerAcs: issuerAcs({ sub: 'receives telemetry' }),
          hearth: hearth({ sub: 'drops ddc-1' }),
          clearsettle: clearsettle({ sub: 'records compInd' }),
          rpcPanel: panel(400, 416, 'Hidden DDC handshake & GET', [
            '+ 1. frame -> action.ready (ddc-1)',
            '+ 2. host -> {} · ACS method POST',
            '+ 3. frame -> action.done -> unmount',
            '+ 4. GET chk_240 -> ready_for_complete',
          ]),
        },
        {
          rpcLink: link('ddcFrame', 'compass', { label: 'RPC ready/done', fromSide: 'l', toSide: 't', tone: 'amber', heads: 'both' }),
          acsPost: link('ddcFrame', 'issuerAcs', { label: 'method POST', fromSide: 'r', toSide: 'b', toShift: -30, labelAt: 0.42, tone: 'amber' }),
          getChk: link('compass', 'hearth', { label: 'GET chk_240', fromSide: 'r', toSide: 'l', tone: 'blue', heads: 'both' }),
          acsSync: link('issuerAcs', 'clearsettle', { label: 'compInd', fromSide: 'b', fromShift: -24, toSide: 'l', labelAt: 0.32, style: 'dashed', tone: 'green' }),
        },
        [
          { path: ['rpcLink'], kind: 'sig', bounce: true, back: 'sig', rate: 0.8 },
          { path: ['acsPost'], kind: 'token', rate: 0.7 },
          { path: ['getChk'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: '3DS challenge',
      chapter: 'technique',
      title: 'Step-up risk emits ...payment.three_ds_challenge during complete_in_progress',
      body: [
        'With <code>chk_240</code> at <code>ready_for_complete</code>, Compass sends <code>POST /checkout-sessions/chk_240/complete</code>. ClearSettle runs 3DS risk scoring and the ACS demands interactive step-up verification for the <code>$240</code> debit.',
        'Hearth &amp; Roam accepts completion with <code>status: "complete_in_progress"</code> and emits a <span class="term">3DS challenge</span> Action under <code>...payment.three_ds_challenge</code> (<code>id: "3ds-1"</code>). This buyer-facing bank prompt runs inside <code>config.url</code>.',
        'While <code>complete_in_progress</code>, <code>PUT</code> and new <code>POST /complete</code> calls are forbidden. If Compass cannot mount the frame, it falls back to <code>continue_url</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'If a Business cannot accept completion first, it returns <code>incomplete</code> with a <code>recoverable</code> error targeting the challenge Action.',
      },
      changes: [
        '+ actions{}: 3DS box & Challenge escalation rules panel',
        '− Hidden DDC Iframe zone, action.ready -> done & Hidden DDC handshake panel',
        '~ SCA compliance DDC done → step-up req',
        '~ Challenge stage DDC cleared → 3DS challenge',
        '~ Checkout status ready_for_complete → complete_in_progress',
      ],
      metrics: {
        sca: { v: 'step-up req', tone: 'warn' },
        stage: '3DS challenge',
        fraudPct: 4,
        status: { v: 'complete_in_progress', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'PUT / complete locked' }),
          vaultpay: vaultpay(),
          chalAction: box(368, 134, 'actions{}: 3DS', {
            icon: 'shield',
            tone: 'amber',
            sub: '...three_ds_challenge · 3ds-1',
            tags: [tag('complete_in_progress', 'amber'), tag('continue_url fallback', 'slate')],
          }),
          issuerAcs: issuerAcs({ sub: 'ARes: Challenge (C)' }),
          hearth: hearth({ sub: 'accepted attempt' }),
          clearsettle: clearsettle({ sub: 'ACS CReq ready' }),
          chalPanel: panel(400, 416, 'Challenge escalation rules', [
            '> status: "complete_in_progress"',
            '+ ...three_ds_challenge: "3ds-1"',
            '! PUT & new /complete forbidden',
            '# config.url owns EMV CReq/CRes',
          ]),
        },
        {
          postComp: link('compass', 'hearth', { label: 'POST /complete', fromSide: 'r', toSide: 'l', tone: 'blue' }),
          authReq: link('hearth', 'clearsettle', { label: 'AReq $240', fromSide: 'b', toSide: 't', tone: 'green' }),
          acsStep: link('clearsettle', 'issuerAcs', { label: 'ARes: step-up', fromSide: 'l', toSide: 'b', toShift: -26, labelAt: 0.32, tone: 'amber' }),
          emitChal: link('hearth', 'chalAction', { label: 'emit 3ds-1', fromSide: 't', toSide: 'r', labelAt: 0.45, tone: 'orange' }),
          readChal: link('chalAction', 'compass', { label: 'mount / URL', fromSide: 'l', toSide: 't', tone: 'amber' }),
        },
        [
          { path: ['postComp'], kind: 'token', rate: 0.7 },
          { path: ['emitChal', 'readChal'], kind: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Mounted frame',
      chapter: 'technique',
      title: 'Compass mounts the visible challenge surface with action.ready',
      body: [
        'Compass validates <code>config.url</code> against ClearSettle’s allowed origins and applies strict <code>frame-src</code> CSP and iframe sandboxing. It then displays a blocking visible modal while freezing Checkout controls beneath.',
        'Before showing Maya’s bank OTP prompt, the surface sends JSON-RPC <code>action.ready</code> with <code>id: "3ds-1"</code> and <code>version: "2026-08-25"</code>.',
        'Compass verifies <code>event.source</code>, <code>event.origin</code>, ID, and version before replying <code>{"result": {}}</code>. Payment Actions scope this handshake to <code>action.ready</code> rather than Embedded Checkout’s <code>ec.ready</code>.',
      ],
      callout: {
        kind: 'insight',
        text: 'Native Android/iOS hosts bridge incoming messages via <code>EmbeddedActionProtocolConsumer</code> and reply via <code>postMessage()</code> on <code>EmbeddedActionProtocol</code>.',
      },
      changes: [
        '+ Visible Challenge Modal zone, 3DS Challenge Frame & action.ready handshake panel',
        '− actions{}: 3DS & Challenge escalation rules panel',
        '~ SCA compliance step-up req → awaiting OTP',
        '~ Challenge stage 3DS challenge → action.ready',
        '~ Fraud risk 4% → 3%',
      ],
      metrics: {
        sca: { v: 'awaiting OTP', tone: 'warn' },
        stage: 'action.ready',
        fraudPct: 3,
        status: { v: 'complete_in_progress', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'sees bank OTP UI' }),
          compass: compass({ sub: 'checks source/origin' }),
          vaultpay: vaultpay(),
          chalZone: zone(380, 134, 296, 144, 'Visible Challenge Modal', {
            tone: 'amber',
            sub: 'CSP · blocking',
          }),
          chalFrame: box(380, 140, '3DS Challenge Frame', {
            icon: 'shield',
            tone: 'amber',
            sub: 'id: "3ds-1" · v2026-08-25',
            tags: [tag('action.ready -> {}', 'amber'), tag('10m ACS cap', 'slate')],
          }),
          issuerAcs: issuerAcs({ sub: 'renders OTP form' }),
          hearth: hearth({ sub: 'awaits callback' }),
          clearsettle: clearsettle({ sub: 'awaits CRes/RReq' }),
          readyPanel: panel(400, 416, 'action.ready handshake', [
            '+ frame -> action.ready (3ds-1)',
            '+ verify source, origin & version',
            '+ host -> {"jsonrpc":"2.0",result:{}}',
            '! untrusted origin: NO reply',
          ]),
        },
        {
          mayaUi: link('maya', 'chalFrame', { label: 'views OTP', fromSide: 'r', toSide: 't', toShift: -32, labelAt: 0.25, tone: 'slate' }),
          readyRpc: link('chalFrame', 'compass', { label: 'action.ready', fromSide: 'l', toSide: 't', tone: 'amber', heads: 'both' }),
          creqLink: link('chalFrame', 'issuerAcs', { label: 'CReq / CRes', fromSide: 'r', toSide: 'b', toShift: -30, labelAt: 0.42, tone: 'amber', heads: 'both' }),
          settleWait: link('hearth', 'clearsettle', { label: 'in progress', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'orange' }),
        },
        [
          { path: ['readyRpc'], kind: 'sig', bounce: true, back: 'sig', rate: 0.8 },
          { path: ['creqLink'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'OTP & GET',
      chapter: 'solution',
      title: 'Maya passes OTP, action.done fires, and GET polling confirms completed',
      body: [
        'Maya enters her bank OTP inside the isolated modal. ClearSettle receives the ACS server callback (<code>transStatus: "Y"</code>), and the surface sends <code>action.done</code> (<code>id: "3ds-1"</code>).',
        'Compass unmounts the modal immediately, ignores duplicate frame events, and polls <code>GET /checkout-sessions/chk_240</code> with bounded backoff (capped at <code>30</code> seconds and <code>expires_at</code>).',
        'Hearth &amp; Roam drops <code>actions</code>, settles the <code>$240</code> charge, and returns <code>status: "completed"</code> with <code>order.id</code> (<code>ord_240</code>), dropping fraud risk to <code>1%</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Never treat <code>action.done</code> or iframe URL changes as proof of payment: only Hearth &amp; Roam’s authoritative <code>GET</code> Checkout confirms <code>completed</code>.',
      },
      changes: [
        '+ chk_240 Completed box & Reconciliation & completion panel',
        '− Visible Challenge Modal zone, 3DS Challenge Frame & action.ready handshake panel',
        '~ SCA compliance awaiting OTP → verified (SCA)',
        '~ Challenge stage action.ready → action.done',
        '~ Fraud risk 3% → 1%',
        '~ Checkout status complete_in_progress → completed',
      ],
      metrics: {
        sca: { v: 'verified (SCA)', tone: 'good' },
        stage: 'action.done',
        fraudPct: { v: 1, tone: 'good' },
        status: { v: 'completed', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'OTP approved!' }),
          compass: compass({ y: 204, sub: 'unmounts + polls GET' }),
          vaultpay: vaultpay({ y: 344 }),
          chkDone: box(400, 204, 'chk_240 Completed', {
            icon: 'service',
            tone: 'green',
            sub: 'order.id: ord_240 · $240',
            tags: [tag('actions omitted', 'green'), tag('SCA verified', 'green')],
          }),
          issuerAcs: issuerAcs({ tone: 'green', sub: 'RReq: transStatus=Y' }),
          hearth: hearth({ y: 204, sub: 'ord_240 saved' }),
          clearsettle: clearsettle({ y: 344, sub: '$240 captured' }),
          donePanel: panel(400, 412, 'Reconciliation & completion', [
            '+ frame -> action.done -> unmount',
            '+ GET chk_240 (<= 30s backoff)',
            '+ status: "completed" + order.id',
            '# 0 remaining actions -> omitted',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'gets receipt', fromSide: 'b', toSide: 't', tone: 'slate' }),
          acsPush: link('issuerAcs', 'clearsettle', { label: 'RReq: Y', fromSide: 'b', fromShift: -24, toSide: 'l', labelAt: 0.72, tone: 'green' }),
          pspDone: link('clearsettle', 'hearth', { label: 'captured', fromSide: 't', toSide: 'b', tone: 'green' }),
          pollOk: link('compass', 'chkDone', { label: 'GET chk_240', tone: 'blue', heads: 'both' }),
          bizState: link('chkDone', 'hearth', { label: 'completed', tone: 'green', heads: 'both' }),
        },
        [
          { path: ['acsPush', 'pspDone'], kind: 'token', rate: 0.8 },
          { path: ['pollOk', 'bizState'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Dismiss & err',
      chapter: 'problem',
      title: 'Buyer dismissal and action.error trigger bounded reconciliation',
      body: [
        'Challenges do not always finish cleanly. A broken frame sends <code>action.error</code> with a diagnostic code (<code>action_unavailable</code>, <code>action_expired</code>, or <code>action_failed</code>), or Maya closes Compass’s modal container mid-OTP.',
        'Every Payment Authentication Action occurrence is strictly single-use: Compass MUST unmount the surface and MUST NOT remount <code>3ds-1</code>.',
        'Compass runs <code>GET /checkout-sessions/chk_240</code> exactly once before falling back to <code>continue_url</code>. By contrast, clicking Cancel inside the bank’s own frame records provider cancellation and emits <code>action.done</code>.',
      ],
      callout: {
        kind: 'warn',
        text: '<code>action.error</code> codes are surface transport diagnostics, never payment outcomes. Never call <code>POST /cancel</code> while <code>continue_url</code> fallback remains.',
      },
      changes: [
        '+ Aborted Surface zone, 3ds-1 Closed / Error box & Dismissal & action.error panel',
        '− chk_240 Completed & Reconciliation & completion panel',
        '~ SCA compliance verified (SCA) → abandoned',
        '~ Challenge stage action.done → action.error',
        '~ Fraud risk 1% → 8%',
        '~ Checkout status completed → complete_in_progress',
      ],
      metrics: {
        sca: { v: 'abandoned', tone: 'warn' },
        stage: 'action.error',
        fraudPct: { v: 8, tone: 'warn' },
        status: { v: 'complete_in_progress', tone: 'warn' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'closes modal' }),
          compass: compass({ sub: '1x GET -> continue_url' }),
          vaultpay: vaultpay(),
          errZone: zone(380, 134, 270, 144, 'Aborted Surface', {
            tone: 'red',
            dashed: true,
            sub: 'single-use ID',
          }),
          errBox: box(380, 140, '3ds-1 Closed / Error', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'action.error | dismissed',
            tags: [tag('no remount', 'red'), tag('1x GET poll', 'amber')],
          }),
          issuerAcs: issuerAcs({ tone: 'amber', sub: 'challenge incomplete' }),
          hearth: hearth({ sub: 'holds continue_url' }),
          clearsettle: clearsettle({ sub: 'pending timeout' }),
          dismissPanel: panel(400, 416, 'Dismissal & action.error rules', [
            '! container close / action.error',
            '! action_unavailable|expired|failed',
            '+ unmount + 1x GET -> continue_url',
            '# bank Cancel button -> action.done',
          ]),
        },
        {
          closeClick: link('maya', 'errBox', { label: 'dismisses', fromSide: 'r', toSide: 't', labelAt: 0.25, style: 'fail' }),
          errMsg: link('errBox', 'compass', { label: 'action.error', fromSide: 'l', toSide: 't', style: 'fail' }),
          singleGet: link('compass', 'hearth', { label: '1x GET -> continue_url', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'amber', heads: 'both' }),
        },
        [
          { path: ['closeClick', 'errMsg'], kind: 'fail', rate: 0.85 },
          { path: ['singleGet'], kind: 'ucp', bounce: true, back: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Auth declined',
      chapter: 'solution',
      title: 'Bank auth failures return to incomplete so Maya can switch cards',
      body: [
        'Suppose Maya enters the wrong OTP three times and her bank rejects 3DS verification. ClearSettle notifies Hearth &amp; Roam server-side.',
        'Hearth &amp; Roam removes single-use <code>3ds-1</code>, transitions <code>chk_240</code> back to <code>status: "incomplete"</code>, and attaches a <code>recoverable</code> error (<code>code: "payment_failed"</code>).',
        'Returning to <code>incomplete</code> unlocks <code>PUT</code> again. Maya swaps to her VaultPay wallet card (<code>instrument_2</code>), which supersedes <code>3ds-1</code>, and calls <code>POST /complete</code>. Only expired or missing sessions emit <code>unrecoverable</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Swapping instruments in <code>incomplete</code> supersedes the prior instrument’s Action: the Business drops stale auth occurrences cleanly.',
      },
      changes: [
        '+ Recoverable Retry box & Recoverable vs unrecoverable panel',
        '− Aborted Surface zone, 3ds-1 Closed / Error & Dismissal & action.error panel',
        '~ Issuer ACS rejects bad OTPs',
        '~ SCA compliance abandoned → retry card 2',
        '~ Challenge stage action.error → payment_failed',
        '~ Fraud risk 8% → 3%',
        '~ Checkout status complete_in_progress → incomplete',
      ],
      metrics: {
        sca: { v: 'retry card 2', tone: 'warn' },
        stage: 'payment_failed',
        fraudPct: 3,
        status: 'incomplete',
      },
      scene: scene(
        {
          maya: maya({ sub: 'picks backup card' }),
          compass: compass({ y: 204, sub: 'PUT instrument_2' }),
          vaultpay: vaultpay({ y: 344, sub: 'mints instrument_2' }),
          retryBox: box(400, 204, 'Recoverable Retry', {
            icon: 'card',
            tone: 'orange',
            sub: 'status: incomplete · PUT open',
            tags: [tag('payment_failed', 'amber'), tag('3ds-1 dropped', 'green')],
          }),
          issuerAcs: issuerAcs({ state: 'down', tone: 'red', sub: '3x bad OTP -> fail' }),
          hearth: hearth({ y: 204, sub: 'drops 3ds-1' }),
          clearsettle: clearsettle({ y: 344, sub: 'retries inst_2' }),
          recoverPanel: panel(400, 412, 'Recoverable vs unrecoverable', [
            '> recoverable + payment_failed',
            '+ PUT instrument_2 supersedes 3ds-1',
            '+ retry POST /complete cleanly',
            '! expired session -> unrecoverable',
          ]),
        },
        {
          acsFail: link('issuerAcs', 'clearsettle', { label: '3DS failed', fromSide: 'b', fromShift: -32, toSide: 'l', labelAt: 0.74, style: 'fail' }),
          swapPick: link('maya', 'compass', { label: 'card 2', fromSide: 'b', toSide: 't', tone: 'slate' }),
          card2: link('vaultpay', 'compass', { label: 'inst_2', fromSide: 't', toSide: 'b', tone: 'violet' }),
          putNew: link('compass', 'retryBox', { label: 'PUT inst_2', tone: 'blue' }),
          bizAccept: link('retryBox', 'hearth', { label: 'supersedes', tone: 'orange', heads: 'both' }),
          reAuth: link('hearth', 'clearsettle', { label: 'new attempt', fromSide: 'b', toSide: 't', tone: 'green' }),
        },
        [
          { path: ['acsFail'], kind: 'fail', rate: 0.7 },
          { path: ['card2', 'putNew', 'bizAccept', 'reAuth'], kind: 'token', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'CSP & agents',
      chapter: 'tradeoff',
      title: 'Interactive 3DS2 breaks unattended agents and demands CSP hygiene',
      body: [
        'Vendor-agnostic Actions keep 3DS2 protocol noise out of Checkout JSON, yet carry two real costs.',
        'First, interactive <code>...payment.three_ds_challenge</code> prompts halt unattended AI agents whenever Maya is offline. Headless platforms must escalate via <code>continue_url</code> or rely on signed AP2 mandates.',
        'Second, embedding external ACS URLs widens browser risk. Platforms must parse strict <code>https</code> URLs without userinfo, enforce allowed origins, strip referrers, and lock <code>frame-src</code> CSP against redirects.',
      ],
      callout: {
        kind: 'insight',
        text: 'When an autonomous agent cannot mount an interactive surface, <code>continue_url</code> hands Maya a live checkout page without losing her cart.',
      },
      changes: [
        '+ Autonomous Agent Gap, Surface Security Gate & Engineering trade-offs panel',
        '− Maya, VaultPay, Recoverable Retry, Issuer ACS, ClearSettle & Recoverable vs unrecoverable panel',
        '~ SCA compliance retry card 2 → CSP + fallback',
        '~ Challenge stage payment_failed → tradeoffs',
        '~ Fraud risk 3% → 2%',
        '~ Checkout status incomplete → requires_escalation',
      ],
      metrics: {
        sca: { v: 'CSP + fallback', tone: 'good' },
        stage: 'tradeoffs',
        fraudPct: { v: 2, tone: 'good' },
        status: 'requires_escalation',
      },
      scene: scene(
        {
          compass: compass({ y: 168, sub: 'unattended or web host' }),
          agentGate: box(400, 108, 'Autonomous Agent Gap', {
            icon: 'clock',
            tone: 'amber',
            sub: 'offline buyer -> continue_url',
            tags: [tag('or ap2_mandate', 'violet')],
          }),
          cspGuard: box(400, 232, 'Surface Security Gate', {
            icon: 'shield',
            tone: 'teal',
            sub: 'https + origin + frame-src CSP',
            tags: [tag('no userinfo', 'teal'), tag('no URL logs', 'slate')],
          }),
          hearth: hearth({ y: 168, sub: 'continue_url' }),
          tradePanel: panel(400, 404, 'Engineering trade-offs', [
            '! interactive 3DS halts async bots',
            '+ fallback: continue_url / AP2',
            '! frame-src CSP blocks redirects',
            '+ advisory RPC; Business rules',
          ]),
        },
        {
          botLink: link('compass', 'agentGate', { label: 'headless', fromSide: 't', toSide: 'l', tone: 'blue' }),
          escLink: link('agentGate', 'hearth', { label: 'continue_url', fromSide: 'r', toSide: 't', tone: 'amber', heads: 'both' }),
          secLink: link('compass', 'cspGuard', { label: 'mount check', fromSide: 'b', toSide: 'l', tone: 'teal' }),
          bizPolicy: link('cspGuard', 'hearth', { label: 'allowed origin', fromSide: 'r', toSide: 'b', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['botLink', 'escLink'], kind: 'ucp', rate: 0.8 },
          { path: ['secLink', 'bizPolicy'], kind: 'sig', bounce: true, back: 'sig', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Payment authentication via Actions keeps 3DS2 clean and isolated',
      body: [
        '<ul class="takeaways"><li>Negotiate <code>dev.ucp.common.payment.authentication</code> alongside <code>dev.ucp.shopping.checkout</code> before emitting 3DS2 Actions; raw tokens alone soft-decline under PSD2 SCA.</li><li><code>actions{}</code> isolates reverse-domain <code>...payment.device_data_collection</code> and <code>...payment.three_ds_challenge</code> with only <code>payment_instrument_id</code> and HTTPS <code>url</code>, keeping EMVCo payloads inside the surface.</li><li>Isolated frames execute JSON-RPC <code>action.ready</code> → <code>{}</code> → <code>action.done</code> or <code>action.error</code> with strict origin, source, and <code>frame-src</code> CSP checks.</li><li>Every Action ID is single-use and advisory: reconcile via bounded <code>GET</code> polling in <code>complete_in_progress</code>, or fall back to <code>continue_url</code> and <code>incomplete</code> instrument swaps.</li><li>Interactive 3DS challenges block unattended AI agents, motivating cryptographic AP2 mandates for autonomous commerce.</li></ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>AP2 Mandates, Split Payments &amp; Payment Terms</b>. Autonomous agent VDC mandates, ordered multi-instrument splits, and deferred payment schedules.',
      },
      changes: [
        '+ Maya, VaultPay, Issuer ACS, ClearSettle, 3DS2 Action Pipeline & 3DS2 via Actions checklist panel',
        '− Autonomous Agent Gap, Surface Security Gate & Engineering trade-offs panel',
        '~ SCA compliance CSP + fallback → verified (SCA)',
        '~ Challenge stage tradeoffs → complete',
        '~ Fraud risk 2% → 1%',
        '~ Checkout status requires_escalation → completed',
      ],
      metrics: {
        sca: { v: 'verified (SCA)', tone: 'good' },
        stage: 'complete',
        fraudPct: { v: 1, tone: 'good' },
        status: { v: 'completed', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'OTP or fallback' }),
          compass: compass({ y: 198, sub: 'CSP + GET reconcile' }),
          vaultpay: vaultpay({ y: 356, sub: 'inst_1 / inst_2' }),
          pipeline: box(400, 198, '3DS2 Action Pipeline', {
            icon: 'shield',
            tone: 'teal',
            sub: 'DDC -> challenge -> GET',
            tags: [tag('action.ready/done', 'amber'), tag('single-use ID', 'green')],
          }),
          issuerAcs: issuerAcs({ tone: 'green', sub: 'SCA verified' }),
          hearth: hearth({ y: 198, sub: 'ord_240 saved' }),
          clearsettle: clearsettle({ y: 356, sub: '$240 settled' }),
          recapPanel: panel(400, 412, '3DS2 via Actions checklist', [
            '+ hidden DDC -> ready_for_complete',
            '+ 3DS challenge -> action.ready/done',
            '+ GET backoff <= 30s -> completed',
            '+ dismiss/fail -> continue_url | PUT',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'pay $240', fromSide: 'b', toSide: 't', tone: 'slate' }),
          tok: link('vaultpay', 'compass', { label: 'token', fromSide: 't', toSide: 'b', labelAt: 0.35, tone: 'violet' }),
          runAct: link('compass', 'pipeline', { label: 'isolated RPC', tone: 'amber', heads: 'both' }),
          bizOut: link('pipeline', 'hearth', { label: 'actions{} / GET', tone: 'orange', heads: 'both' }),
          acsOut: link('issuerAcs', 'clearsettle', { label: 'AReq / RReq', fromSide: 'b', fromShift: -24, toSide: 'l', labelAt: 0.72, tone: 'green', heads: 'both' }),
          settle: link('hearth', 'clearsettle', { label: 'settle', fromSide: 'b', toSide: 't', tone: 'green' }),
        },
        [
          { path: ['tok'], kind: 'token', rate: 0.7 },
          { path: ['runAct'], kind: 'sig', bounce: true, back: 'sig', rate: 0.8 },
          { path: ['bizOut'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
        ],
      ),
    },
  ],
};
