import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Buyer), Compass (Host / Platform), Hearth & Roam (Business / MoR),
// VaultPay (Payment Handler / Credential Provider), and the sandboxed EP frame.
const maya = (o = {}) => box(92, 88, 'Maya', { icon: 'user', tone: 'slate', sub: 'Buyer · $65', ...o });
const compass = (o = {}) => box(92, 214, 'Compass Host', { icon: 'globe', tone: 'blue', sub: 'Platform app', ...o });
const epZone = (o = {}) =>
  zone(660, 184, 256, 176, 'Sandboxed Frame', {
    tone: 'teal',
    sub: 'credentialless',
    ...o,
  });
const epBridge = (o = {}) =>
  box(380, 214, 'EP Channel', { icon: 'connector', tone: 'teal', sub: 'JSON-RPC 2.0', ...o });
const epFrame = (o = {}) =>
  box(660, 198, 'Hearth & Roam UI', { icon: 'cart', tone: 'orange', sub: 'engraving + terms', ...o });

export default {
  id: 'embedded-protocol',
  title: 'Embedded Protocol (EP): Delegated Checkout UI',
  summary: 'Keeping buyers in-context inside sandboxed iframes or WebViews via JSON-RPC 2.0 and delegated actions.',
  minutes: 10,
  level: 'intermediate',
  checks: {
    // Step 6 uses the literal 37-char OpenRPC method name `ec.payment.instruments_change_request`.
    ignore: ['long-text@step 6'],
  },
  metrics: [
    { key: 'dropPct', label: 'Escalation dropoff', unit: '%', better: 'lower' },
    { key: 'isolated', label: 'Host isolation' },
    { key: 'fields', label: 'Custom UI fields' },
    { key: 'state', label: 'Handshake state' },
  ],
  legend: ['ucp', 'profile', 'token', 'fail'],
  goals: [
    { text: 'Why full-tab redirects cause high escalation dropoff', step: 2 },
    { text: 'How Embedded Protocol mounts continue_url in a sandboxed JSON-RPC 2.0 channel', step: 3 },
    { text: 'How ec.ready negotiates delegations and ec.start signals UI visibility', step: 4 },
    { text: 'How change notifications keep Compass synchronized without touching iframe DOM', step: 5 },
    { text: 'How delegated credentials, ec.auth, and ec.window.open_request work safely', step: 6 },
    { text: 'How ec.complete, ec.error, CSP security, and continue_url fallback operate', step: 7 },
  ],
  quiz: [
    {
      q: 'Compass embeds Hearth &amp; Roam’s <code>continue_url</code> with <code>ec_delegate=payment.credential,window.open</code>. Inside <code>ec.ready</code>, the frame sends <code>delegate: ["payment.credential"]</code> and <code>auth: { type: "oauth" }</code>. Compass responds with an <code>upgrade.port</code> <code>MessagePort</code>. What happens next?',
      options: [
        'The frame reads the initial credential from that reply and sends ec.start over window.postMessage',
        'The frame discards other fields in that reply, switches to the MessagePort, and resends ec.ready',
        'Compass injects the OAuth token into the iframe DOM directly so ec.start can skip authentication',
        'Hearth &amp; Roam must still send ec.window.open_request because Compass requested window.open',
      ],
      answer: 1,
      why: 'Under the EP handshake contract, whenever a host replies to <code>ec.ready</code> with an <code>upgrade.port</code>, the embedded context must discard all other fields in that response, switch to the transferred <code>MessagePort</code>, and send a fresh <code>ec.ready</code> over it. Accepted delegations follow <code>config.delegate ⊇ ec_delegate ⊇ ec.ready delegate</code>, so <code>window.open</code> stays inside the frame.',
    },
    {
      q: 'Inside the embedded frame, Maya adds a custom kettle engraving note that changes shipping and tax totals. How does Hearth &amp; Roam synchronize Compass’s side summary?',
      options: [
        'It sends an ec.line_items.change request with an id and waits for Compass to return status: "success"',
        'It emits a delta patch containing only the changed engraving field and shipping cents inside ec.totals.change',
        'It polls Compass over REST PUT /checkout-sessions/chk_42 so Compass stays decoupled from iframe events',
        'It emits ec.line_items.change first and ec.totals.change second as notifications without id, each holding full checkout state',
      ],
      answer: 3,
      why: 'State change notifications omit <code>id</code> (the host must never reply) and always carry the full current <code>checkout</code> object rather than partial patches. Whenever a domain change also updates totals, the business must send the domain-specific notification first and <code>ec.totals.change</code> second.',
    },
    {
      q: 'A compromised script inside the embedded frame tries to fire <code>ec.payment.credential_request</code> on page load without Maya clicking anything. How must Compass defend Maya?',
      options: [
        'Reject unsolicited requests with recoverable error not_allowed_error and never release a token without user confirmation UI',
        'Return HTTP 429 Too Many Requests with Retry-After and require a fresh Idempotency-Key on the next RPC call',
        'Silently return Maya’s VaultPay token inside result.checkout so the checkout completes before the script retries',
        'Switch the iframe from credentialless mode back to normal cookies so the browser blocks cross-origin tokens',
      ],
      answer: 0,
      why: 'Embedded Checkout prevents unsolicited payment requests by making the host the sole trusted initiator: Compass must show explicit user confirmation UI before releasing a <code>delegated credential</code>, rejecting missing user activation with <code>not_allowed_error</code>. Server-side <code>429</code> and <code>Idempotency-Key</code> rules do not apply inside EP.',
    },
    {
      q: 'Compass receives an unknown JSON-RPC method in one session, an <code>ec.error</code> notification with <code>continue_url</code> in another, and also serves a text-only SMS shopper. How should Compass handle each?',
      options: [
        'Emit ec.error for the unknown method, ignore continue_url on ec.error, and render an invisible iframe for SMS',
        'Return JSON-RPC error -32601 on the Host side, tear down the frame on ec.error, and skip continue_url on SMS',
        'Return JSON-RPC error -32601 for unknown methods, tear down to continue_url on ec.error, and open external continue_url on SMS',
        'Use result.ucp.status: "error" for the unknown method, keep the frame open after ec.error, and open a MessageChannel for SMS',
      ],
      answer: 2,
      why: 'JSON-RPC <code>error</code> (such as <code>-32601 Method not found</code>) is reserved strictly for transport-level protocol failures. Session-fatal <code>ec.error</code> notifications require tearing down the embedded frame and handing off to <code>continue_url</code> when present, while text-only surfaces with no WebView host fall back directly to external <code>continue_url</code>.',
    },
  ],
  steps: [
    {
      short: 'Escalation',
      chapter: 'setup',
      title: 'Headless REST hits requires_escalation on custom kettle UI',
      body: [
        'Maya asks Compass to buy a $65 pour-over kettle from Hearth &amp; Roam over REST. She also wants a 24-character laser engraving note and custom gift-age terms.',
        'Headless REST fields cannot collect that bespoke merchant UI cleanly. Hearth &amp; Roam replies with <code>status: "requires_escalation"</code> and a <code>continue_url</code>.',
        'In <code>ucp.services["dev.ucp.shopping"]</code>, the response also includes an <code>embedded</code> entry whose <code>config.delegate[]</code> lists allowed host delegations.',
      ],
      callout: {
        kind: 'insight',
        text: 'Even when discovery advertises <code>transport: "embedded"</code>, each checkout response confirms per-session availability via <code>config.delegate</code>.',
      },
      metrics: { dropPct: 0, isolated: 'headless', fields: 'blocked', state: 'escalated' },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'REST caller' }),
          restBridge: box(380, 214, 'REST Session', {
            icon: 'connector',
            tone: 'teal',
            sub: 'chk_42 · $65',
          }),
          hearth: box(668, 214, 'Hearth & Roam', {
            icon: 'cart',
            tone: 'orange',
            sub: 'requires_escalation',
            tags: [tag('continue_url', 'amber')],
          }),
          escPanel: panel(400, 396, 'Checkout response (chk_42)', [
            '> status: "requires_escalation"',
            '+ continue_url: .../checkout/42',
            '! needs: engraving + gift terms',
            '+ services["dev.ucp.shopping"]',
            '  embedded.config.delegate[]',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'kettle', fromSide: 'b', toSide: 't', tone: 'slate' }),
          restReq: link('compass', 'restBridge', { label: 'POST /checkout', tone: 'blue' }),
          restRes: link('restBridge', 'hearth', { label: 'custom UI?', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['ask'], kind: 'ucp', rate: 0.6 },
          { path: ['restReq', 'restRes'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Tab dropoff',
      chapter: 'problem',
      title: 'Full-tab redirects break context and raise escalation dropoff',
      body: [
        'Without an embedded channel, Compass kicks Maya out of the assistant into a standalone mobile browser tab at <code>continue_url</code>.',
        'Maya loses her assistant context, side order summary, and saved VaultPay sheet. She has to re-type contact and card details on an unfamiliar screen.',
        'Meanwhile, Compass goes blind to her edits and completion state, driving illustrative escalation dropoff up to <code>38%</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Full-tab redirects sever assistant context and force manual form re-entry right when the buyer is ready to pay.',
      },
      changes: [
        '+ External Tab, Blind Hearth & Roam Web, and redirect dropoff panel',
        '− REST Session, Hearth & Roam, and Checkout response panel',
        '~ Escalation dropoff 0% → 38%',
        '~ Host isolation headless → new tab',
        '~ Custom UI fields blocked → external',
        '~ Handshake state escalated → lost ctx',
      ],
      metrics: {
        dropPct: { v: 38, tone: 'bad' },
        isolated: { v: 'new tab', tone: 'bad' },
        fields: { v: 'external', tone: 'warn' },
        state: { v: 'lost ctx', tone: 'bad' },
      },
      scene: scene(
        {
          maya: maya({ sub: 're-types card' }),
          compass: compass({ state: 'dim', sub: 'blind to checkout', tags: [tag('lost context', 'red')] }),
          extTab: box(380, 106, 'External Tab', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'leaves Compass app',
          }),
          hearth: box(668, 214, 'Hearth & Roam Web', {
            icon: 'cart',
            tone: 'orange',
            sub: 'isolated browser tab',
          }),
          dropPanel: panel(400, 396, 'Full-tab redirect abandonment', [
            '! kicks Maya to separate tab',
            '! loses VaultPay + assistant chat',
            '! Compass blind to cart edits',
            '! escalation dropoff: 38% (ex.)',
          ]),
        },
        {
          kick: link('compass', 'extTab', { label: 'redirect out', fromSide: 'r', toSide: 'l', tone: 'red', style: 'dashed' }),
          retype: link('maya', 'extTab', { label: 'abandons', tone: 'red', style: 'fail' }),
          loadWeb: link('extTab', 'hearth', { label: 'cold web', fromSide: 'r', toSide: 't', tone: 'orange' }),
          noSync: link('hearth', 'compass', { label: 'no sync back', fromSide: 'l', toSide: 'r', tone: 'red', style: 'fail' }),
        },
        [
          { path: ['kick', 'loadWeb'], kind: 'ucp', rate: 0.7 },
          { path: ['retype'], kind: 'fail', rate: 0.9 },
          { path: ['noSync'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'EP channel',
      chapter: 'solution',
      title: 'Embedded Protocol opens a sandboxed JSON-RPC 2.0 channel',
      body: [
        'To keep Maya in-app, Compass uses the <span class="term">Embedded Protocol</span> (EP), a UCP binding embedding Business UI in a sandboxed iframe or WebView over JSON-RPC 2.0.',
        'Compass appends <code>ec_version=2026-08-25</code>, requested <code>ec_delegate</code> tokens, and optional <code>ec_auth</code> or <code>ec_color_scheme</code> to <code>continue_url</code>. That cuts early exits to an illustrative <code>24%</code>.',
        'Web hosts communicate over <code>postMessage</code> (upgradable to a <code>MessageChannel</code>). Native iOS and Android hosts inject <code>EmbeddedCheckoutProtocolConsumer</code> and <code>EmbeddedCheckoutProtocol</code> bridges.',
      ],
      callout: {
        kind: 'tip',
        text: 'Passing <code>ec_*</code> parameters in the query string avoids custom HTTP headers that iframes and WebViews often strip.',
      },
      changes: [
        '+ Sandboxed Frame zone, EP Channel, Hearth & Roam UI, and config panel',
        '− External Tab, Hearth & Roam Web, and redirect dropoff panel',
        '~ Escalation dropoff 38% → 24%',
        '~ Host isolation new tab → sandboxed',
        '~ Custom UI fields external → in-frame',
        '~ Handshake state lost ctx → channel open',
      ],
      metrics: {
        dropPct: 24,
        isolated: { v: 'sandboxed', tone: 'good' },
        fields: { v: 'in-frame', tone: 'good' },
        state: 'channel open',
      },
      scene: scene(
        {
          maya: maya({ sub: 'stays in Compass' }),
          compass: compass({ sub: 'mounts continue_url' }),
          epBridge: epBridge({ sub: 'postMessage / bridge' }),
          epZone: epZone(),
          epFrame: epFrame({ tags: [tag('isolated DOM', 'green')] }),
          cfgPanel: panel(400, 396, 'embedded_config & ec_* URL params', [
            '> continue_url?ec_version=2026-08-25',
            '+ &ec_delegate=payment.credential',
            '+ &ec_color_scheme=light|dark',
            '+ web: postMessage / MessageChannel',
            '+ app: EmbeddedCheckoutProtocol*',
          ]),
        },
        {
          useApp: link('maya', 'compass', { label: 'in-app', fromSide: 'b', toSide: 't', tone: 'slate' }),
          mount: link('compass', 'epBridge', { label: 'continue_url', tone: 'teal' }),
          rpc: link('epBridge', 'epFrame', { label: 'JSON-RPC', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['useApp'], kind: 'ucp', rate: 0.6 },
          { path: ['mount', 'rpc'], kind: 'profile', bounce: true, back: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'ec.ready',
      chapter: 'technique',
      title: 'Handshake: ec.ready negotiates delegations and ec.start shows UI',
      body: [
        'Once rendered, the embedded checkout sends an <span class="term">ec.ready</span> request, the mandatory handshake declaring accepted <code>delegate[]</code> capabilities and optional <code>auth</code> needs.',
        'Accepted delegations narrow along <code>config.delegate ⊇ ec_delegate ⊇ ec.ready delegate</code>. Compass checks origin, confirms <code>ucp.version</code> in the <code>ec.ready</code> response (or sends <code>upgrade.port</code>, prompting a fresh <code>ec.ready</code>), and passes allowed initial context.',
        'Next, the frame emits an <code>ec.start</code> notification carrying the full <code>checkout</code> object without Compass touching the iframe DOM.',
      ],
      callout: {
        kind: 'insight',
        text: 'If Compass returns an <code>upgrade.port</code> in the <code>ec.ready</code> response, the frame must discard other fields in that reply and resend <code>ec.ready</code> on the port.',
      },
      changes: [
        '+ Handshake RPC sequence panel',
        '− embedded_config & ec_* URL params panel',
        '~ EP Channel → origin + port',
        '~ Handshake state channel open → ec.start',
      ],
      metrics: {
        dropPct: 24,
        isolated: 'sandboxed',
        fields: 'in-frame',
        state: { v: 'ec.start', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'sees checkout' }),
          compass: compass({ sub: 'ec_version ok' }),
          epBridge: epBridge({ sub: 'origin + port' }),
          epZone: epZone({ sub: 'no DOM access' }),
          epFrame: epFrame({ sub: 'delegate[] subset', tags: [tag('UI visible', 'green')] }),
          hsPanel: panel(400, 396, 'EP Handshake (ec.ready -> ec.start)', [
            '> 1. frame -> ec.ready(delegate[])',
            '+ 2. host  -> result(ucp.version)',
            '#    or upgrade.port -> re-ready',
            '+ 3. frame -> ec.start(checkout)',
            '# host never touches iframe DOM',
          ]),
        },
        {
          useApp: link('maya', 'compass', { label: 'views', fromSide: 'b', toSide: 't', tone: 'slate' }),
          readyOut: link('epBridge', 'compass', {
            label: 'ec.ready',
            fromShift: -14,
            toShift: -14,
            tone: 'teal',
          }),
          readyIn: link('compass', 'epBridge', {
            label: 'result + port',
            fromShift: 14,
            toShift: 14,
            tone: 'blue',
          }),
          frameWire: link('epFrame', 'epBridge', { label: 'ec.start', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['frameWire', 'readyOut'], kind: 'profile', rate: 0.8 },
          { path: ['readyIn'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'State sync',
      chapter: 'technique',
      title: 'State change notifications keep Compass synchronized',
      body: [
        'Maya enters her <code>"Happy Trail, Maya"</code> engraving note, updates her email, and adjusts shipping inside the frame. Compass keeps its side order summary live without scraping DOM inputs.',
        'Instead, Hearth &amp; Roam emits JSON-RPC notifications (omitting <code>id</code>, with no reply allowed): <code>ec.line_items.change</code>, <code>ec.buyer.change</code>, <code>ec.messages.change</code>, and <code>ec.totals.change</code>.',
        'Every state notification carries the complete current <code>checkout</code> object, not diffs. Whenever totals also shift, the domain notification arrives first and <code>ec.totals.change</code> arrives second.',
      ],
      callout: {
        kind: 'tip',
        text: 'Notifications never include a JSON-RPC <code>id</code>, and hosts must never reply to them: they are one-way snapshots.',
      },
      changes: [
        '+ Live State Change Notifications panel',
        '− EP Handshake panel',
        '~ Custom UI fields in-frame → 2 custom ok',
        '~ Handshake state ec.start → synced',
      ],
      metrics: {
        dropPct: 24,
        isolated: 'sandboxed',
        fields: { v: '2 custom ok', tone: 'good' },
        state: 'synced',
      },
      scene: scene(
        {
          maya: maya({ sub: 'types engraving' }),
          compass: compass({ sub: 'updates summary', tags: [tag('summary live', 'green')] }),
          epBridge: epBridge({ sub: 'no id · no reply' }),
          epZone: epZone({ sub: 'notifications' }),
          epFrame: epFrame({ sub: '2 custom fields ok' }),
          syncPanel: panel(400, 396, 'Full-Checkout State Notifications', [
            '> ec.line_items.change (full chk)',
            '> ec.buyer.change      (full chk)',
            '> ec.messages.change   (errs/info)',
            '+ ec.totals.change     (sent last)',
            '# notifications omit id (no reply)',
          ]),
        },
        {
          edits: link('maya', 'compass', { label: 'summary', fromSide: 'b', toSide: 't', tone: 'slate', heads: 'both' }),
          notify: link('epBridge', 'compass', { label: 'ec.*.change', tone: 'teal' }),
          emit: link('epFrame', 'epBridge', { label: 'full chk', tone: 'orange' }),
        },
        [
          { path: ['emit', 'notify'], kind: 'ucp', rate: 1.0 },
          { path: ['edits'], kind: 'profile', rate: 0.5 },
        ],
      ),
    },
    {
      short: 'Delegation',
      chapter: 'technique',
      title: 'Delegated requests hand wallet, auth, and links to Compass',
      body: [
        'Maya taps Pay. Because <code>payment.instruments_change</code>, <code>payment.credential</code>, and <code>window.open</code> were negotiated in <code>delegate[]</code>, the frame delegates native wallet UI to Compass.',
        'Hearth &amp; Roam sends JSON-RPC requests (with <code>id</code>): <code>ec.payment.instruments_change_request</code>, <code>ec.payment.credential_request</code>, <code>ec.auth</code> for token refresh, or <code>ec.window.open_request</code> for HTTPS policy links.',
        'Compass opens VaultPay’s native sheet, confirms Maya’s intent, and returns a <span class="term">delegated credential</span>, a single-use token released only after explicit user confirmation. That cuts illustrative dropoff to <code>16%</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Hosts must require real user activation and confirmation UI before releasing a token: reject unsolicited calls with <code>not_allowed_error</code>.',
      },
      changes: [
        '+ VaultPay Handler and Delegated Host Requests panel',
        '− Full-Checkout State Notifications panel',
        '~ Escalation dropoff 24% → 16%',
        '~ Handshake state synced → delegated',
      ],
      metrics: {
        dropPct: 16,
        isolated: 'sandboxed',
        fields: '2 custom ok',
        state: 'delegated',
      },
      scene: scene(
        {
          maya: maya({ sub: 'biometric tap' }),
          compass: compass({ sub: 'native sheet + PUT', tags: [tag('user activation', 'amber')] }),
          epBridge: epBridge({ y: 128, sub: 'RPC with id' }),
          vaultPay: box(380, 244, 'VaultPay Handler', {
            icon: 'key',
            tone: 'violet',
            sub: 'single-use token',
          }),
          epZone: epZone({ y: 164, h: 176, sub: 'awaits host' }),
          epFrame: epFrame({ y: 178, sub: 'PUT instruments', tags: [tag('no raw PAN', 'green')] }),
          delPanel: panel(400, 396, 'Delegated Host Requests (with id)', [
            '> ec.payment.instruments_change_*',
            '> ec.payment.credential_request',
            '+ ec.auth (OAuth / JWT refresh)',
            '+ ec.window.open_request (https)',
            '! blocks silent token calls',
          ]),
        },
        {
          tap: link('maya', 'compass', { label: 'confirms', fromSide: 'b', toSide: 't', tone: 'slate' }),
          reqDel: link('epBridge', 'compass', {
            label: '_request (id)',
            fromSide: 'l',
            toSide: 'r',
            fromShift: -12,
            toShift: -14,
            mid: 0.65,
            labelAt: 0.35,
            tone: 'teal',
          }),
          resDel: link('compass', 'epBridge', {
            label: 'PUT cred',
            fromSide: 'r',
            toSide: 'l',
            fromShift: 6,
            toShift: 12,
            mid: 0.82,
            labelAt: 0.28,
            tone: 'blue',
          }),
          mintTok: link('compass', 'vaultPay', {
            label: 'wallet sheet',
            fromSide: 'r',
            toSide: 'l',
            fromShift: 20,
            tone: 'violet',
            heads: 'both',
          }),
          frameAsk: link('epFrame', 'epBridge', { label: 'pay click', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['frameAsk', 'reqDel'], kind: 'ucp', rate: 0.8 },
          { path: ['mintTok'], kind: 'token', bounce: true, back: 'token', rate: 0.9 },
          { path: ['resDel'], kind: 'token', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'ec.complete',
      chapter: 'technique',
      title: 'ec.complete finishes checkout while ec.error handles fatal breaks',
      body: [
        'Hearth &amp; Roam charges the token, creates order <code>ord_42</code>, and emits <span class="term">ec.complete</span>, the lifecycle notification delivering final <code>checkout</code> and <code>order</code> confirmation. Compass closes the frame at <code>12%</code> illustrative dropoff.',
        'If a fatal session error occurs (<code>security_error</code> or <code>invalid_state_error</code>), the frame emits <code>ec.error</code> with <code>continue_url</code> so Compass tears down the iframe.',
        'Transport-level JSON-RPC <code>error</code> handles malformed frames like <code>-32601</code>. Server rules like HTTP <code>429</code> rate limits and <code>Idempotency-Key</code> do not apply inside EP.',
      ],
      callout: {
        kind: 'insight',
        text: 'Keep business errors in <code>result.ucp.status: "error"</code> or <code>ec.messages.change</code>; reserve JSON-RPC <code>error</code> for invalid transport frames.',
      },
      changes: [
        '+ ec.error / -32601 node and Completion vs Error panel',
        '− VaultPay Handler and Delegated Host Requests panel',
        '~ Escalation dropoff 16% → 12%',
        '~ Handshake state delegated → ec.complete',
      ],
      metrics: {
        dropPct: { v: 12, tone: 'good' },
        isolated: 'sandboxed',
        fields: '2 custom ok',
        state: { v: 'ec.complete', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'order ord_42 ok' }),
          compass: compass({ sub: 'closes · 12% drop', tags: [tag('ord_42 confirmed', 'green')] }),
          epBridge: epBridge({ y: 142, sub: 'lifecycle / error' }),
          errNode: box(380, 256, 'ec.error / -32601', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'teardown + continue',
          }),
          epZone: epZone({ y: 164, h: 176, sub: 'ends or aborts' }),
          epFrame: epFrame({ y: 178, sub: 'ord_42 created' }),
          endPanel: panel(400, 396, 'Completion vs Error Layers', [
            '+ ec.complete -> order + permalink',
            '! ec.error -> teardown + fallback',
            '! JSON-RPC error: -32601 transport',
            '# no 429 / Idempotency-Key in EP',
          ]),
        },
        {
          doneUser: link('compass', 'maya', { label: 'receipt', fromSide: 't', toSide: 'b', tone: 'slate' }),
          doneEvt: link('epBridge', 'compass', { label: 'ec.complete', tone: 'teal' }),
          frameDone: link('epFrame', 'epBridge', { label: 'ord_42', tone: 'orange' }),
          fatalEvt: link('epBridge', 'errNode', {
            label: 'ec.error',
            fromSide: 'b',
            toSide: 't',
            style: 'fail',
          }),
        },
        [
          { path: ['frameDone', 'doneEvt', 'doneUser'], kind: 'ucp', rate: 0.9 },
          { path: ['fatalEvt'], kind: 'fail', rate: 0.6 },
        ],
      ),
    },
    {
      short: 'Security',
      chapter: 'tradeoff',
      title: 'Security rules: CSP, sandbox attributes, and strict origin checks',
      body: [
        'Embedding merchant checkout UI creates clickjacking, cookie tracking, and origin-spoofing risks if configured loosely. Both sides must enforce Content Security Policy rules.',
        'Hearth &amp; Roam sends <code>frame-ancestors &lt;host_origin&gt;</code>, while Compass sets <code>frame-src</code> (directly or via an intermediate host-subdomain iframe).',
        'Compass applies <code>sandbox="allow-scripts allow-forms allow-same-origin"</code> and <code>credentialless</code> to block top-level navigation and cross-site cookies. It also checks <code>event.origin</code> against <code>continue_url</code> on every <code>postMessage</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never accept a <code>postMessage</code> or transfer a <code>MessagePort</code> without checking that <code>event.origin</code> matches <code>continue_url</code>.',
      },
      changes: [
        '+ Origin Gate, Spoofed Origin block, and EP Browser Defenses panel',
        '− EP Channel, ec.error / -32601 node, and Completion vs Error panel',
        '~ Host isolation sandboxed → CSP+origin',
        '~ Handshake state ec.complete → origin-gated',
      ],
      metrics: {
        dropPct: 12,
        isolated: { v: 'CSP+origin', tone: 'warn' },
        fields: '2 custom ok',
        state: 'origin-gated',
      },
      scene: scene(
        {
          maya: maya({ sub: 'protected session' }),
          compass: compass({ sub: 'CSP frame-src' }),
          secGate: box(380, 142, 'Origin Gate', {
            icon: 'shield',
            tone: 'amber',
            sub: 'event.origin check',
          }),
          spoof: box(380, 256, 'Spoofed Origin', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'security_error',
          }),
          epZone: zone(660, 164, 256, 176, 'Sandboxed Iframe', {
            tone: 'amber',
            sub: 'credentialless',
          }),
          epFrame: epFrame({ y: 178, sub: 'CSP frame-ancestors' }),
          secPanel: panel(400, 396, 'Mandatory EP Browser Defenses', [
            '+ Biz CSP: frame-ancestors <host>',
            '+ Host CSP: frame-src / sub-frame',
            '+ sandbox: scripts+forms+origin',
            '+ credentialless -> no cookie leak',
            '! validate event.origin every msg',
          ]),
        },
        {
          userOk: link('maya', 'compass', { label: 'in-app', fromSide: 'b', toSide: 't', tone: 'slate' }),
          hostCheck: link('compass', 'secGate', { label: 'postMessage', tone: 'blue', heads: 'both' }),
          validFrame: link('secGate', 'epFrame', { label: 'origin ok', tone: 'teal', heads: 'both' }),
          blockSpoof: link('spoof', 'secGate', { label: 'bad origin', style: 'fail', fromSide: 't', toSide: 'b' }),
        },
        [
          { path: ['hostCheck', 'validFrame'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.8 },
          { path: ['blockSpoof'], kind: 'fail', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Fallback',
      chapter: 'tradeoff',
      title: 'Text-only surfaces lack iframe hosts and fall back to continue_url',
      body: [
        'Embedded Protocol cannot run everywhere. Text-only SMS assistants, voice speakers, and terminal CLIs lack a browser iframe or WebView to mount <code>continue_url</code>.',
        'Likewise, Hearth &amp; Roam can omit the <code>embedded</code> service binding on high-risk orders even when service-level discovery advertises EP.',
        'When no EP host or session binding exists, Compass degrades to opening raw external <code>continue_url</code> in a browser tab. That trades higher dropoff (<code>38%</code>) for universal reach.',
      ],
      callout: {
        kind: 'tip',
        text: 'Always treat <code>continue_url</code> as your baseline fallback: if <code>embedded</code> is absent from the response or host surface, hand off externally.',
      },
      changes: [
        '+ SMS / Voice Agent, No EP Host block, continue_url Link, Hearth & Roam Web, and Fallback panel',
        '− Maya, Origin Gate, Spoofed Origin, Sandboxed Iframe, Hearth & Roam UI, and Browser Defenses panel',
        '~ Escalation dropoff 12% → 38%',
        '~ Host isolation CSP+origin → external',
        '~ Custom UI fields 2 custom ok → hosted web',
        '~ Handshake state origin-gated → fallback URL',
      ],
      metrics: {
        dropPct: { v: 38, tone: 'warn' },
        isolated: { v: 'external', tone: 'warn' },
        fields: 'hosted web',
        state: { v: 'fallback URL', tone: 'warn' },
      },
      scene: scene(
        {
          textAgent: box(96, 98, 'SMS / Voice Agent', {
            icon: 'phone',
            tone: 'slate',
            sub: 'text-only surface',
          }),
          noEp: box(380, 98, 'No EP Host', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'no iframe / WebView',
          }),
          compass: compass({ x: 96, y: 222, icon: 'split', sub: 'checks embedded' }),
          extLink: box(380, 222, 'continue_url Link', {
            icon: 'globe',
            tone: 'amber',
            sub: 'external browser',
            tags: [tag('38% dropoff risk', 'amber')],
          }),
          hearth: box(668, 222, 'Hearth & Roam Web', {
            icon: 'cart',
            tone: 'orange',
            sub: 'standard web checkout',
          }),
          fbPanel: panel(400, 396, 'When EP Cannot Run -> Fallback', [
            '! text / voice / CLI: no WebView',
            '! response omits embedded binding',
            '+ degrade to raw continue_url',
            '# trades in-app UX for reach',
          ]),
        },
        {
          tryEp: link('textAgent', 'noEp', { label: 'no frame', style: 'fail' }),
          pickFb: link('compass', 'extLink', { label: 'fallback URL', tone: 'amber' }),
          openWeb: link('extLink', 'hearth', { label: 'full-tab web', tone: 'orange' }),
        },
        [
          { path: ['tryEp'], kind: 'fail', rate: 0.7 },
          { path: ['pickFb', 'openWeb'], kind: 'ucp', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: safe delegated UI with Embedded Protocol',
      body: [
        `<ul class="takeaways">
          <li><b>Escalation in context:</b> When REST hits <code>requires_escalation</code>, EP renders <code>continue_url</code> in-app with <code>embedded_config</code>, keeping illustrative dropoff near <code>12%</code> vs <code>38%</code>.</li>
          <li><b>Sandboxed JSON-RPC 2.0:</b> Load <code>continue_url</code> with <code>ec_version</code> and <code>ec_delegate</code> over <code>postMessage</code> (or <code>MessageChannel</code>) and native WebView bridges.</li>
          <li><b>Handshake &amp; live sync:</b> Complete <code>ec.ready</code> → <code>ec.start</code> without touching iframe DOM, then sync full checkout state via <code>.change</code> notifications (<code>ec.totals.change</code> last).</li>
          <li><b>Delegated actions &amp; completion:</b> Answer <code>ec.payment.credential_request</code>, <code>ec.auth</code>, and <code>ec.window.open_request</code> only on user activation, ending with <code>ec.complete</code> or <code>ec.error</code>.</li>
          <li><b>Defense &amp; fallback:</b> Enforce CSP <code>frame-ancestors</code>/<code>frame-src</code>, <code>credentialless</code> sandboxes, strict <code>event.origin</code> checks, and external <code>continue_url</code> fallback on text surfaces.</li>
        </ul>`,
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Stateless Handoffs: continue_url &amp; Permalinks</b>. How zero-session entry links and fallback URLs move shoppers cleanly into checkout.',
      },
      changes: [
        '+ Maya, VaultPay Handler, Sandboxed Frame, EP Channel, Hearth & Roam UI, and Checklist panel',
        '− SMS / Voice Agent, No EP Host, continue_url Link, Hearth & Roam Web, and Fallback panel',
        '~ Escalation dropoff 38% → 12%',
        '~ Host isolation external → CSP+sandbox',
        '~ Custom UI fields hosted web → 2 custom ok',
        '~ Handshake state fallback URL → ec.complete',
      ],
      metrics: {
        dropPct: { v: 12, tone: 'good' },
        isolated: { v: 'CSP+sandbox', tone: 'good' },
        fields: { v: '2 custom ok', tone: 'good' },
        state: { v: 'ec.complete', tone: 'good' },
      },
      scene: scene(
        {
          maya: maya({ sub: 'stays in-app' }),
          compass: compass({ sub: 'CSP + wallet UI', tags: [tag('12% dropoff', 'green')] }),
          epBridge: epBridge({ y: 128, sub: 'ec.ready -> complete' }),
          vaultPay: box(380, 244, 'VaultPay Handler', {
            icon: 'key',
            tone: 'violet',
            sub: 'delegated token',
          }),
          epZone: epZone({ y: 164, h: 176, sub: 'CSP + sandbox' }),
          epFrame: epFrame({ y: 178, sub: 'ord_42 confirmed', tags: [tag('v2026-08-25', 'green')] }),
          recapPanel: panel(400, 396, 'Embedded Protocol Checklist', [
            '+ ec_version + ec_delegate URL',
            '+ ec.ready -> ec.start handshake',
            '+ full-checkout .change sync',
            '+ user-activated credential req',
            '+ CSP + origin + continue_url',
          ]),
        },
        {
          inApp: link('maya', 'compass', { label: 'in-app', fromSide: 'b', toSide: 't', tone: 'slate', heads: 'both' }),
          wallet: link('compass', 'vaultPay', {
            label: 'confirm',
            fromSide: 'r',
            toSide: 'l',
            fromShift: 16,
            tone: 'violet',
            heads: 'both',
          }),
          hostRpc: link('compass', 'epBridge', {
            label: 'JSON-RPC 2.0',
            fromSide: 'r',
            toSide: 'l',
            fromShift: -12,
            tone: 'teal',
            heads: 'both',
          }),
          frameLink: link('epBridge', 'epFrame', { label: 'isolated UI', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['inApp', 'hostRpc', 'frameLink'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.8 },
          { path: ['wallet'], kind: 'token', bounce: true, back: 'token', rate: 0.7 },
        ],
      ),
    },
  ],
};
