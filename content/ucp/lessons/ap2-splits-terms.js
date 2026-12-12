import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), VaultPay (Credential Provider),
// Hearth & Roam (Business / MoR), and ClearSettle (PSP · Acquirer).
const maya = (o = {}) =>
  box(92, 60, 'Maya', { icon: 'user', tone: 'slate', sub: 'budget <= 40000¢', ...o });

const compass = (o = {}) =>
  box(92, 206, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const vaultpay = (o = {}) =>
  box(92, 352, 'VaultPay', { icon: 'key', tone: 'violet', sub: 'Credential Provider', ...o });

const hearth = (o = {}) =>
  box(694, 206, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

const clearsettle = (o = {}) =>
  box(694, 352, 'ClearSettle', { icon: 'bank', tone: 'green', sub: 'PSP · Acquirer', ...o });

export default {
  id: 'ap2-splits-terms',
  title: 'AP2 Mandates, Split Payments & Payment Terms',
  summary: 'Cryptographic AP2 mandates, multi-instrument split payments, and selectable payment schedules in v2026-08-25.',
  minutes: 11,
  level: 'advanced',
  checks: {
    // Steps 6 and 11 cite the literal 37-char capability ID `dev.ucp.common.payment.split_payments`.
    ignore: ['long-text@step 6', 'long-text@step 11'],
  },
  metrics: [
    { key: 'mandateOk', label: 'Mandate verified' },
    { key: 'insts', label: 'Instruments' },
    { key: 'dueCents', label: 'Due now', unit: '¢' },
    { key: 'defCents', label: 'Deferred', unit: '¢' },
  ],
  legend: ['token', 'sig', 'ucp', 'fail'],
  goals: [
    { text: 'Why unattended checkout lacks cryptographic buyer authorization proof', step: 2 },
    { text: 'How AP2 mandates lock sessions and sign checkouts via JCS canonicalization', step: 3 },
    { text: 'How VaultPay issues nested Checkout and Payment Mandate VDCs', step: 4 },
    { text: 'How split payments enforce combinations, priority order, and atomic void', step: 6 },
    { text: 'How payment terms schedule dues, filter instruments, and attach disclosures', step: 8 },
  ],
  quiz: [
    {
      q: 'Compass negotiates <code>dev.ucp.common.payment.ap2_mandate</code> on Hearth &amp; Roam’s <code>chk_400</code> session. An integration omits <code>ap2.checkout_mandate</code> on <code>POST /complete</code>, or drops an extra field before JCS. What happens?',
      options: [
        'Hearth &amp; Roam falls back to standard checkout without mandates so Maya’s order completes',
        'The session stays locked: missing checkout_mandate errors, and dropping fields breaks JCS',
        'ClearSettle verifies payment_mandate alone and ignores any missing checkout_mandate field',
        'Compass hashes raw HTTP bytes with Content-Digest instead of running JCS canonicalization',
      ],
      answer: 1,
      why: 'Once negotiated, AP2 security-locks the session: missing <code>ap2.checkout_mandate</code> fails with <code>mandate_required</code>. JCS signs the complete checkout JSON minus only <code>ap2</code>, so dropping any other field breaks verification.',
    },
    {
      q: 'Under <code>dev.ucp.common.payment.split_payments</code>, Compass submits <code>[gift_card (open), card]</code> for <code>40,000</code>¢. The gift card authorizes <code>5,000</code>¢ provisionally, then the card declines. What must Hearth &amp; Roam return?',
      options: [
        'Set status to completed for 5,000¢ and record the remaining 35,000¢ as an order adjustment',
        'Report amount: 5000 on the gift card and keep the 5,000¢ hold active until Compass retries',
        'Return incomplete with severity requires_buyer_input since card declines always open a web UI',
        'Void the gift card hold, omit amount on both instruments, and emit recoverable payment_failed',
      ],
      answer: 3,
      why: 'Split payments are atomic: Hearth &amp; Roam must void provisional holds, omit <code>amount</code> on uncharged or voided instruments, and emit <code>payment_failed</code> with <code>severity: "recoverable"</code> so Compass can resubmit cleanly.',
    },
    {
      q: 'Maya wants to combine her <code>5,000</code>¢ gift card with a <code>2</code>-schedule <code>payment_term</code> (deposit now plus deferred balance on shipment) for her <code>$400</code> grinder. How does UCP <code>v2026-08-25</code> handle this?',
      options: [
        'Multi-schedule terms require 1 instrument for all schedules; split_payments and gift_card drop',
        'Hearth &amp; Roam charges 5,000¢ to the gift card now and charges both schedules to Maya’s Visa',
        'Compass attaches two payment_mandate tokens inside payment.terms[1] so ClearSettle splits later',
        'VaultPay converts the gift card balance into an open-amount deposit token across both schedules',
      ],
      answer: 0,
      why: 'Per <code>terms.md</code>, a term with more than one schedule must be funded by a single instrument capable of every schedule. Split payments compose only with 1-schedule terms, and immediate-only gift cards are filtered out.',
    },
    {
      q: 'Maya chooses the <code>2</code>-schedule deposit term on <code>chk_400</code>, which carries a forfeiture <code>policy</code> and a <code>presentation: "disclosure"</code> warning. Which rule applies from checkout through <code>dev.ucp.shopping.order</code>?',
      options: [
        'Compass omits selected_term_id on update and copies every offered term onto the final Order',
        'Compass may collapse the disclosure behind an info icon if it shows the policy description text',
        'Compass shows the disclosure near path (or escalates), and Order carries only accepted_term',
        'Hearth &amp; Roam mutates accepted_term schedules on the Order whenever post-purchase refunds occur',
      ],
      answer: 2,
      why: 'Platforms must keep disclosures visible near <code>path</code> without collapsing or hiding them (or escalate via <code>continue_url</code>). At completion, only <code>payment.accepted_term</code> and its disclosure project onto the Order; later refunds go in <code>adjustments[]</code>.',
    },
  ],
  steps: [
    {
      short: 'Auto-buy',
      chapter: 'setup',
      title: 'Maya sets Compass to auto-buy a $400 espresso grinder',
      body: [
        'Maya configures Compass to monitor Hearth &amp; Roam’s commercial espresso grinder and buy automatically whenever it drops to <code>$400</code> (<code>40,000</code>¢).',
        'When the sale hits, Maya is away from her screen. Compass opens checkout session <code>chk_400</code> at <code>40,000</code>¢ using <code>1</code> default card slot.',
        'Maya also holds a <code>$50</code> (<code>5,000</code>¢) Hearth &amp; Roam gift card and wants flexible payment timing, starting with unattended approval.',
      ],
      callout: {
        kind: 'insight',
        text: 'Autonomous shopping removes live checkout clicks, so Hearth &amp; Roam and ClearSettle never observe Maya typing at a screen.',
      },
      metrics: { mandateOk: 'pending', insts: 1, dueCents: 40000, defCents: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'away from screen', tags: [tag('budget <= 40000c', 'slate')] }),
          compass: compass({ sub: 'Platform · auto-buy' }),
          vaultpay: vaultpay({ sub: 'CP · wallet & keys' }),
          chkBox: box(400, 206, 'Checkout chk_400', {
            icon: 'file',
            tone: 'orange',
            sub: 'grinder · 40000¢',
            tags: [tag('unattended', 'amber')],
          }),
          hearth: hearth(),
          clearsettle: clearsettle(),
          setupPanel: panel(400, 428, 'Autonomous trigger chk_400', [
            '# Maya away; Compass watches price',
            '> Item: Grinder ($400 = 40000c)',
            '> Wants: 5000c gift card + card',
            '> Needs: unattended buyer proof',
          ]),
        },
        {
          rule: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'auto rule', tone: 'slate' }),
          create: link('compass', 'chkBox', { label: 'POST /checkout', tone: 'blue' }),
          toBiz: link('chkBox', 'hearth', { label: '40000¢', tone: 'orange' }),
          toPsp: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'await auth', tone: 'green' }),
        },
        [{ path: ['rule', 'create', 'toBiz'], kind: 'ucp', rate: 0.7 }],
      ),
    },
    {
      short: 'No proof',
      chapter: 'problem',
      title: 'Unattended checkout lacks proof Maya authorized $400',
      body: [
        'Compass sends <code>POST /complete</code> for <code>40,000</code>¢ while Maya is offline. Neither Hearth &amp; Roam nor ClearSettle sees cryptographic proof she approved that cart.',
        'Transport signatures authenticate Compass’s server, not Maya’s budget ceiling or whether prices shifted before completion.',
        'Without non-repudiable buyer evidence, Hearth &amp; Roam marks the checkout <code>untrusted</code> and blocks debit to prevent chargeback disputes.',
      ],
      callout: {
        kind: 'warn',
        text: 'Server-to-server HTTP signatures prove who sent a request, not that an absent shopper approved a specific cart and total.',
      },
      changes: [
        '+ Untrusted unattended attempt panel',
        '~ Checkout chk_400 flagged untrusted',
        '− Autonomous trigger chk_400 panel',
        '~ Mandate verified pending → untrusted',
      ],
      metrics: { mandateOk: { v: 'untrusted', tone: 'bad' }, insts: 1, dueCents: 40000, defCents: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'offline · no click' }),
          compass: compass({ sub: 'unverified intent' }),
          vaultpay: vaultpay({ state: 'dim', sub: 'no VDC issued' }),
          chkBox: box(400, 206, 'Checkout chk_400', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: '40000¢ · no buyer proof',
            tags: [tag('untrusted', 'red')],
          }),
          hearth: hearth({ tone: 'red', sub: 'chargeback risk' }),
          clearsettle: clearsettle({ state: 'dim', sub: 'blocks blind debit' }),
          probPanel: panel(400, 428, 'Untrusted unattended attempt', [
            '! Maya absent: no browser click',
            '! No proof of exact 40000c cart',
            '! Price could change pre-complete',
            '! Dispute risk blocks settlement',
          ]),
        },
        {
          rule: link('maya', 'compass', { fromSide: 'b', toSide: 't', style: 'dashed', label: 'offline', tone: 'slate' }),
          tryPay: link('compass', 'chkBox', { label: 'POST /complete?', style: 'fail' }),
          rejectBiz: link('chkBox', 'hearth', { label: 'no proof!', style: 'fail' }),
          blockPsp: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 't', style: 'fail', label: 'untrusted' }),
        },
        [{ path: ['tryPay', 'rejectBiz', 'blockPsp'], kind: 'fail', rate: 0.8 }],
      ),
    },
    {
      short: 'AP2 lock',
      chapter: 'solution',
      title: 'AP2 activation locks the session and signs checkout via JCS',
      body: [
        'Both profiles negotiate an <span class="term">AP2 mandate</span> via <code>dev.ucp.common.payment.ap2_mandate</code>: a cryptographic intent framework in <code>ucp.capabilities</code> that locks the session against unprotected fallback.',
        'Hearth &amp; Roam strips only <code>ap2</code> from the full checkout JSON and applies <span class="term">JCS canonicalization</span>: deterministic JSON byte ordering under RFC 8785.',
        'It signs header plus canonical bytes into <code>ap2.merchant_authorization</code>, a detached JWS (<code>ES256</code> + <code>kid</code>) verified via <code>/.well-known/ucp</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Exclude only <code>ap2</code> before JCS; stripping any other member alters canonical bytes and invalidates <code>merchant_authorization</code>.',
      },
      changes: [
        '+ /.well-known/ucp, AP2 Security Lock zone, JCS Checkout Signer & AP2 lock & JCS signing panel',
        '− Checkout chk_400 & Untrusted unattended attempt panel',
        '~ Mandate verified untrusted → biz signed',
      ],
      metrics: { mandateOk: { v: 'biz signed', tone: 'warn' }, insts: 1, dueCents: 40000, defCents: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'pre-authorized' }),
          compass: compass({ sub: 'verifies JWS + kid' }),
          vaultpay: vaultpay({ sub: 'ready to sign VDC' }),
          wellKnown: box(400, 62, '/.well-known/ucp', {
            icon: 'file',
            tone: 'teal',
            sub: 'keys[] · vp_formats',
          }),
          ap2Zone: zone(400, 224, 290, 146, 'AP2 Security Lock', {
            tone: 'amber',
            sub: 'ap2_mandate',
          }),
          jcsSigner: box(400, 224, 'JCS Checkout Signer', {
            icon: 'shield',
            tone: 'amber',
            sub: 'RFC 8785 -> merchant_auth',
            tags: [tag('session locked', 'amber'), tag('ES256 + kid', 'teal')],
          }),
          hearth: hearth({ sub: 'signs chk_400' }),
          clearsettle: clearsettle({ sub: 'awaits mandates' }),
          ap2Panel: panel(400, 428, 'AP2 lock & JCS signing', [
            '+ ucp.capabilities locks session',
            '+ Strip only ap2; keep ucp + rest',
            '+ JCS (RFC 8785) -> canonical bytes',
            '+ Detached JWS: hdr..sig (ES256)',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'policy ok', tone: 'slate' }),
          pubKey: link('hearth', 'wellKnown', { fromSide: 't', toSide: 'r', style: 'dashed', label: 'keys[]', tone: 'teal' }),
          getKey: link('wellKnown', 'compass', { fromSide: 'b', toSide: 't', toShift: 36, mid: 0.32, style: 'dashed', label: 'fetch kid', tone: 'teal' }),
          bizSign: link('hearth', 'jcsSigner', { label: 'sign chk_400', tone: 'amber' }),
          toPlat: link('jcsSigner', 'compass', { label: 'merchant_auth', tone: 'blue' }),
        },
        [
          { path: ['pubKey', 'getKey'], kind: 'sig', rate: 0.55 },
          { path: ['bizSign', 'toPlat'], kind: 'sig', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'VDC mandates',
      chapter: 'technique',
      title: 'VaultPay issues Maya-signed Checkout and Payment Mandate VDCs',
      body: [
        'Compass verifies <code>ap2.merchant_authorization</code> against Hearth &amp; Roam’s <code>keys[]</code>. Next, VaultPay issues two Maya-signed SD-JWT+kb Verifiable Digital Credentials (VDCs).',
        'First, <code>ap2.checkout_mandate</code> embeds the complete signed checkout (including <code>merchant_authorization</code>), creating nested proof binding Maya to Hearth &amp; Roam’s terms.',
        'Second, the payment mandate inside <code>credential.token</code> hashes that checkout, letting Hearth &amp; Roam and ClearSettle verify non-repudiable authorization independently.',
      ],
      callout: {
        kind: 'insight',
        text: 'Nested binding protects both sides: Business verifies <code>checkout_mandate</code>, and ClearSettle verifies the payment mandate against the checkout hash.',
      },
      changes: [
        '+ AP2 VDC Mandates & Nested VDC verification panel',
        '− /.well-known/ucp, AP2 Security Lock, JCS Checkout Signer & AP2 lock & JCS signing panel',
        '~ Mandate verified biz signed → VDC verified',
      ],
      metrics: { mandateOk: { v: 'VDC verified', tone: 'good' }, insts: 1, dueCents: 40000, defCents: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'delegates VDC key' }),
          compass: compass({ sub: 'submits /complete' }),
          vaultpay: vaultpay({ sub: 'issues SD-JWT+kb', tags: [tag('Maya key bound', 'violet')] }),
          vdcHub: box(400, 206, 'AP2 VDC Mandates', {
            icon: 'lock',
            tone: 'violet',
            sub: 'checkout_mandate + token',
            tags: [tag('VDC verified', 'green'), tag('hash bound', 'teal')],
          }),
          hearth: hearth({ sub: 'verifies chk VDC' }),
          clearsettle: clearsettle({ sub: 'verifies pay VDC' }),
          vdcPanel: panel(400, 428, 'Nested VDC verification', [
            '+ ap2.checkout_mandate (SD-JWT+kb)',
            '+ Wraps full chk + merchant_auth',
            '+ credential.token: pay mandate',
            '+ missing -> mandate_required err',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'intent ok', tone: 'slate' }),
          mint: link('vaultpay', 'compass', { fromSide: 't', toSide: 'b', heads: 'both', label: 'mint VDCs', tone: 'violet' }),
          toVdc: link('compass', 'vdcHub', { label: 'POST /complete', tone: 'blue' }),
          toBiz: link('vdcHub', 'hearth', { label: 'checkout_mandate', tone: 'orange' }),
          toPsp: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 't', label: 'pay mandate', tone: 'green' }),
        },
        [
          { path: ['mint', 'toVdc', 'toBiz'], kind: 'token', rate: 0.8 },
          { path: ['toPsp'], kind: 'sig', rate: 0.7 },
        ],
      ),
    },
    {
      short: '1-inst limit',
      chapter: 'problem',
      title: 'Core checkout accepts only one instrument, blocking Maya’s gift card',
      body: [
        'Maya’s AP2 mandates are verified, yet core <code>dev.ucp.shopping.checkout</code> allows only <code>1</code> payment instrument per session.',
        'Maya wants to drain her <code>5,000</code>¢ (<code>$50</code>) Hearth &amp; Roam gift card first and put the remaining <code>35,000</code>¢ on Visa.',
        'Submitting two instruments without multi-instrument capability negotiation fails schema checks, forcing Maya either to skip her gift card or pay manually.',
      ],
      callout: {
        kind: 'warn',
        text: 'Core <code>payment</code> rejects multi-instrument arrays unless both profiles negotiate multi-instrument rules.',
      },
      changes: [
        '+ Gift Card (5000¢), Visa Card (35000¢) & Single-instrument ceiling panel',
        '− AP2 VDC Mandates & Nested VDC verification panel',
        '~ Instruments flagged at 1 cap',
      ],
      metrics: { mandateOk: { v: 'VDC verified', tone: 'good' }, insts: { v: 1, tone: 'bad' }, dueCents: 40000, defCents: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'has 2 instruments' }),
          compass: compass({ sub: 'sends 2 insts?' }),
          vaultpay: vaultpay({ sub: 'holds card + GC' }),
          gcBox: box(400, 128, 'Gift Card (5000¢)', {
            icon: 'card',
            tone: 'teal',
            sub: 'Hearth & Roam balance',
          }),
          cardBox: box(400, 274, 'Visa Card (35000¢)', {
            icon: 'card',
            tone: 'violet',
            sub: 'remainder 35000¢',
          }),
          hearth: hearth({ tone: 'red', state: 'hot', sub: 'max 1 instrument!', tags: [tag('insts: 1 cap', 'red')] }),
          clearsettle: clearsettle({ state: 'dim', sub: 'awaiting 2nd inst' }),
          capPanel: panel(400, 428, 'Single-instrument ceiling', [
            '! Core payment: max 1 instrument',
            '! Gift card 5000c + Visa 35000c',
            '! Second instrument rejected',
            '> Need multi-instrument capability',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'use both', tone: 'slate' }),
          mint: link('vaultpay', 'compass', { fromSide: 't', toSide: 'b', label: '2 tokens', tone: 'violet' }),
          sendGc: link('compass', 'gcBox', { fromSide: 'r', toSide: 'l', label: 'inst[0]', tone: 'teal' }),
          sendCard: link('compass', 'cardBox', { fromSide: 'r', toSide: 'l', label: 'inst[1]', tone: 'violet' }),
          gcOk: link('gcBox', 'hearth', { fromSide: 'r', toSide: 'l', toShift: -12, label: 'ok alone', tone: 'amber' }),
          cardFail: link('cardBox', 'hearth', { fromSide: 'r', toSide: 'l', toShift: 12, label: 'rejected!', style: 'fail' }),
        },
        [
          { path: ['sendGc', 'gcOk'], kind: 'token', rate: 0.7 },
          { path: ['sendCard', 'cardFail'], kind: 'fail', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Split rules',
      chapter: 'solution',
      title: 'Split payments allocate gift card first, then Visa remainder',
      body: [
        'Hearth &amp; Roam enables <span class="term">split payments</span> (<code>dev.ucp.common.payment.split_payments</code>), advertising <code>allowed_combinations</code> of <code>instrument_group</code> constraints like <code>1</code> <code>card</code> plus up to <code>2</code> <code>gift_card</code> slots.',
        'Compass submits <code>payment.instruments</code> in <b>allocation priority order</b>: <code>gift_card</code> first (open-amount or <code>5000</code>¢), then open-amount <code>card</code> for the remainder.',
        'Hearth &amp; Roam derives contributions in array order, charges <code>5,000</code>¢ + <code>35,000</code>¢ = <code>40,000</code>¢, and reports actual <code>amount</code> per instrument.',
      ],
      callout: {
        kind: 'tip',
        text: 'Array order governs amount allocation, not processor sequence. Response <code>amount</code> is informational; each request states fresh intent.',
      },
      changes: [
        '+ allowed_combinations & Split allocation & rules panel',
        '− Single-instrument ceiling panel',
        '~ Gift Card & Visa authorized 5000¢ + 35000¢',
        '~ Instruments 1 → 2',
      ],
      metrics: { mandateOk: { v: 'VDC verified', tone: 'good' }, insts: { v: 2, tone: 'good' }, dueCents: 40000, defCents: 0 },
      scene: scene(
        {
          maya: maya({ sub: '5000c + 35000c' }),
          compass: compass({ sub: 'priority [GC, Card]' }),
          vaultpay: vaultpay({ sub: '2 bound tokens' }),
          splitRule: box(400, 62, 'allowed_combinations', {
            icon: 'split',
            tone: 'teal',
            sub: 'card[1..1] + gift_card[0..2]',
          }),
          gcBox: box(400, 168, 'Gift Card (5000¢)', {
            icon: 'card',
            tone: 'teal',
            sub: 'priority [0] -> amount: 5000',
          }),
          cardBox: box(400, 274, 'Visa Card (35000¢)', {
            icon: 'card',
            tone: 'green',
            sub: 'priority [1] -> amount: 35000',
          }),
          hearth: hearth({ sub: 'reports actuals', tags: [tag('5000 + 35000', 'green')] }),
          clearsettle: clearsettle({ sub: 'captures 35000¢' }),
          splitPanel: panel(400, 428, 'Split allocation & rules', [
            '+ instrument_group: types, min, max',
            '+ [0] gift_card: open -> 5000c actual',
            '+ [1] card: remainder -> 35000c',
            '+ 1-schedule total: 40000c settled',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'ok split', tone: 'slate' }),
          cfg: link('hearth', 'splitRule', { fromSide: 't', toSide: 'r', style: 'dashed', label: 'publishes', tone: 'teal' }),
          sendGc: link('compass', 'gcBox', { fromSide: 'r', toSide: 'l', label: '[0] open', tone: 'teal' }),
          sendCard: link('compass', 'cardBox', { fromSide: 'r', toSide: 'l', label: '[1] rem', tone: 'violet' }),
          gcOk: link('gcBox', 'hearth', { fromSide: 'r', toSide: 'l', toShift: -12, label: '5000¢', tone: 'teal' }),
          cardOk: link('cardBox', 'hearth', { fromSide: 'r', toSide: 'l', toShift: 12, label: '35000¢', tone: 'green' }),
          settle: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 't', label: '35000¢', tone: 'green' }),
        },
        [
          { path: ['cfg'], kind: 'ucp', rate: 0.6 },
          { path: ['sendGc', 'gcOk'], kind: 'token', rate: 0.8 },
          { path: ['sendCard', 'cardOk', 'settle'], kind: 'token', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Atomic void',
      chapter: 'technique',
      title: 'Card decline voids the gift card hold and recovers cleanly',
      body: [
        'Suppose ClearSettle declines Maya’s card (<code>instruments[1]</code>) after Hearth &amp; Roam provisionally held her <code>5,000</code>¢ gift card.',
        'Split authorizations are atomic: Hearth &amp; Roam voids the gift card hold, omits <code>amount</code> on both instruments, and leaves Maya uncharged.',
        'It returns <code>status: "incomplete"</code> with an <code>info</code> balance message and <code>payment_failed</code> (<code>severity: "recoverable"</code>). Compass retries the full set with a fresh <code>Idempotency-Key</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Split state never persists across requests. Each retry submits the full instrument array from scratch with a new <code>Idempotency-Key</code>.',
      },
      changes: [
        '+ Atomic rollback & retry panel',
        '− allowed_combinations & Split allocation & rules panel',
        '~ Gift Card voided & Visa Card declined',
        '~ Instruments 2 → 2 (warn)',
      ],
      metrics: { mandateOk: { v: 'VDC verified', tone: 'good' }, insts: { v: 2, tone: 'warn' }, dueCents: 40000, defCents: 0 },
      scene: scene(
        {
          maya: maya({ sub: 'picks backup card' }),
          compass: compass({ sub: 'new Idempotency-Key' }),
          vaultpay: vaultpay({ sub: 'mints backup tok' }),
          gcBox: box(400, 130, 'Gift Card (voided)', {
            icon: 'card',
            tone: 'amber',
            sub: 'hold voided · amount omitted',
            tags: [tag('info: $50 avail', 'teal')],
          }),
          cardBox: box(400, 264, 'Visa Card (declined)', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'payment_failed · recoverable',
            tags: [tag('path: $[1]', 'red')],
          }),
          hearth: hearth({ sub: 'voids [0] · recov' }),
          clearsettle: clearsettle({ tone: 'red', sub: 'insufficient funds' }),
          voidPanel: panel(400, 428, 'Atomic rollback & retry', [
            '! [1] card -> payment_failed (recov)',
            '+ [0] gift card hold voided ($0)',
            '+ Both omit amount in response',
            '> Retry full array + fresh Idem-Key',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'retry card', tone: 'slate' }),
          sendGc: link('compass', 'gcBox', { fromSide: 'r', toSide: 'l', label: '[0] open', tone: 'amber' }),
          sendCard: link('compass', 'cardBox', { fromSide: 'r', toSide: 'l', label: '[1] Visa', style: 'fail' }),
          voidGc: link('hearth', 'gcBox', { fromSide: 'l', toSide: 'r', style: 'dashed', labelAt: 0.68, label: 'void hold', tone: 'amber' }),
          decline: link('clearsettle', 'hearth', { fromSide: 't', toSide: 'b', style: 'fail', label: 'declined' }),
        },
        [
          { path: ['sendCard'], kind: 'fail', rate: 0.8 },
          { path: ['decline'], kind: 'fail', rate: 0.7 },
          { path: ['voidGc'], kind: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Pay terms',
      chapter: 'technique',
      title: 'Payment terms schedule dues and filter ineligible instruments',
      body: [
        'Hearth &amp; Roam also negotiates <span class="term">payment terms</span> (<code>dev.ucp.common.payment.terms</code>), offering <code>terms[]</code> of <code>payment_term</code> and <code>payment_schedule</code> options plus <code>selected_term_id</code>.',
        'Maya compares <code>pt_pay_now</code> (<code>1</code> <code>immediate</code> schedule = <code>40,000</code>¢) with <code>pt_deposit_ship</code>: <code>15,000</code>¢ <code>immediate</code> deposit plus <code>25,000</code>¢ <code>deferred</code> on shipment (omitting <code>due_at</code>).',
        'Selecting <code>pt_deposit_ship</code> triggers runtime filtering: multi-schedule terms require <code>1</code> instrument able to fund all schedules, dropping gift cards and split funding.',
      ],
      callout: {
        kind: 'insight',
        text: 'Maya cannot pair her <code>5,000</code>¢ gift card with <code>10,000</code>¢ deposit + <code>25,000</code>¢ deferred: <code>terms.md</code> allows splits only on <code>1</code>-schedule terms and excludes immediate-only handlers.',
      },
      changes: [
        '+ pt_deposit_ship, Eligibility Filter & Payment terms & eligibility panel',
        '− Gift Card (voided), Visa Card (declined) & Atomic rollback & retry panel',
        '~ Instruments 2 → 1',
        '~ Due now 40000 → 15000',
        '~ Deferred 0 → 25000',
      ],
      metrics: { mandateOk: { v: 'VDC verified', tone: 'good' }, insts: 1, dueCents: 15000, defCents: 25000 },
      scene: scene(
        {
          maya: maya({ sub: 'picks deposit term' }),
          compass: compass({ sub: 'selected_term_id' }),
          vaultpay: vaultpay({ sub: 'card token (1 inst)' }),
          termBox: box(400, 128, 'pt_deposit_ship', {
            icon: 'clock',
            tone: 'teal',
            sub: '15000¢ now + 25000¢ ship',
            tags: [tag('2 schedules = 40000c', 'teal')],
          }),
          eligBox: box(400, 266, 'Eligibility Filter', {
            icon: 'filter',
            tone: 'amber',
            sub: 'drops gift_card & splits',
            tags: [tag('insts: 1 card', 'green')],
          }),
          hearth: hearth({ sub: 'recomputes state' }),
          clearsettle: clearsettle({ sub: 'delayed capture ok' }),
          termsPanel: panel(400, 428, 'Payment terms & eligibility', [
            '+ immediate: 15000c due at complete',
            '+ deferred: 25000c on ship (no due_at)',
            '! >1 schedule forbids split_payments',
            '+ ucp.payment_handlers -> card only',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'deposit plan', tone: 'slate' }),
          mint: link('vaultpay', 'compass', { fromSide: 't', toSide: 'b', label: '1 card VDC', tone: 'violet' }),
          selTerm: link('compass', 'termBox', { fromSide: 'r', toSide: 'l', label: 'Update term_id', tone: 'blue' }),
          termBiz: link('termBox', 'hearth', { fromSide: 'r', toSide: 'l', toShift: -12, label: 'selected_term_id', tone: 'teal' }),
          bizElig: link('hearth', 'eligBox', { fromSide: 'l', toSide: 'r', fromShift: 12, labelAt: 0.45, label: 'filter', tone: 'amber' }),
          eligPlat: link('eligBox', 'compass', { fromSide: 'l', toSide: 'r', toShift: 14, label: 'card only (1)', tone: 'orange' }),
        },
        [
          { path: ['selTerm', 'termBiz'], kind: 'ucp', rate: 0.75 },
          { path: ['bizElig', 'eligPlat'], kind: 'ucp', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Disclosures',
      chapter: 'technique',
      title: 'Mandatory disclosures travel from checkout to Order accepted_term',
      body: [
        'Deposit schedules carry display duties: Hearth &amp; Roam pairs a <code>policy</code> targeting <code>$.payment.terms[1]</code> with a <code>messages[]</code> warning set to <code>presentation: "disclosure"</code>.',
        'Compass MUST show that disclosure near <code>path</code> without collapsing or hiding it, escalating via <code>continue_url</code> if it cannot.',
        'On <code>POST /complete</code> (omitting <code>selected_term_id</code>), <code>dev.ucp.shopping.order</code> projects only <code>payment.accepted_term</code> (<code>15,000</code>¢ paid + <code>25,000</code>¢ due) and retargets the disclosure.',
      ],
      callout: {
        kind: 'tip',
        text: 'Order <code>accepted_term</code> is an immutable record of agreed timing. Later refunds go into <code>adjustments[]</code>, never mutating schedules.',
      },
      changes: [
        '+ Disclosure Warning, Order accepted_term & Disclosures & Order projection panel',
        '− pt_deposit_ship, Handler Eligibility Filter & Payment terms & eligibility panel',
        '~ ClearSettle settles 15000¢ immediate deposit',
      ],
      metrics: { mandateOk: { v: 'VDC verified', tone: 'good' }, insts: 1, dueCents: 15000, defCents: 25000 },
      scene: scene(
        {
          maya: maya({ sub: 'sees disclosure' }),
          compass: compass({ sub: 'renders in proximity' }),
          vaultpay: vaultpay({ sub: '15000¢ + future auth' }),
          discBox: box(400, 128, 'Disclosure Warning', {
            icon: 'bell',
            tone: 'pink',
            sub: 'disclosure notice',
            tags: [tag('no collapse / hide', 'amber')],
          }),
          orderBox: box(400, 266, 'Order accepted_term', {
            icon: 'registry',
            tone: 'orange',
            sub: '15000c paid + 25000c ship',
            tags: [tag('dev.ucp.shopping.order', 'teal')],
          }),
          hearth: hearth({ sub: 'creates Order' }),
          clearsettle: clearsettle({ sub: 'captures 15000¢' }),
          ordPanel: panel(400, 428, 'Disclosures & Order projection', [
            '+ policy + warning -> must display',
            '+ Or escalate via continue_url',
            '+ Omit selected_term_id on complete',
            '+ Order drops terms[]; keeps accepted',
          ]),
        },
        {
          mayaRead: link('compass', 'maya', { fromSide: 't', toSide: 'b', label: 'reads notice', tone: 'slate' }),
          showDisc: link('discBox', 'compass', { fromSide: 'l', toSide: 'r', toShift: -12, label: 'near path', tone: 'pink' }),
          complete: link('compass', 'orderBox', { fromSide: 'r', toSide: 'l', label: 'POST /complete', tone: 'blue' }),
          toBiz: link('orderBox', 'hearth', { fromSide: 'r', toSide: 'l', toShift: 12, label: 'accepted_term', tone: 'orange' }),
          retarget: link('hearth', 'discBox', { fromSide: 'l', toSide: 'r', fromShift: -12, label: 'policy path', tone: 'pink' }),
          settle: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 't', label: '15000¢ now', tone: 'green' }),
        },
        [
          { path: ['retarget', 'showDisc', 'mayaRead'], kind: 'ucp', rate: 0.7 },
          { path: ['complete', 'toBiz', 'settle'], kind: 'token', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Cryptographic proof, atomic splits, and deferred terms add operational costs',
      body: [
        'Each extension solves a real commerce constraint while adding operational work across Compass, Hearth &amp; Roam, VaultPay, and ClearSettle.',
        'AP2 requires RFC 8785 JCS canonicalization over full checkouts plus three-party key resolution. Split payments add partial-void retries when a secondary card declines.',
        'Deferred payment terms carry post-purchase collection risk outside UCP and require strict, non-collapsible disclosure rendering.',
      ],
      callout: {
        kind: 'warn',
        text: 'Payment terms disclose when money is due, not how capture succeeds later: delayed collection risk stays with Hearth &amp; Roam and ClearSettle.',
      },
      changes: [
        '+ AP2: JCS + Key Ops, Split: Void & Recovery, Terms: Collection Risk & Production cost matrix panel',
        '− Disclosure Warning, Order accepted_term & Disclosures & Order projection panel',
        '~ Instruments 1 → 1 or 2',
      ],
      metrics: { mandateOk: { v: 'VDC verified', tone: 'good' }, insts: '1 or 2', dueCents: 15000, defCents: 25000 },
      scene: scene(
        {
          maya: maya({ sub: 'protected & informed' }),
          compass: compass({ sub: 'JCS + retry + UX' }),
          vaultpay: vaultpay({ sub: 'VDC + key binding' }),
          ap2Cost: box(400, 74, 'AP2: JCS + Key Ops', {
            icon: 'shield',
            tone: 'amber',
            sub: 'RFC 8785 + 3-party keys',
          }),
          splitCost: box(400, 188, 'Split: Void & Recovery', {
            icon: 'split',
            tone: 'violet',
            sub: 'stateless · void retries',
          }),
          termsCost: box(400, 302, 'Terms: Collection Risk', {
            icon: 'clock',
            tone: 'pink',
            sub: 'deferred · strict UX',
          }),
          hearth: hearth({ sub: 'voids + collects' }),
          clearsettle: clearsettle({ sub: 'captures + voids' }),
          tradePanel: panel(400, 428, 'Production cost matrix', [
            '! AP2: full JCS + JWK/VDC verify',
            '! Splits: void retries on [1] fail',
            '! Terms: default risk + disclosures',
            '+ Pick only needed extensions',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'delegated', tone: 'slate' }),
          vLink: link('vaultpay', 'compass', { fromSide: 't', toSide: 'b', style: 'dashed', label: 'VDC keys', tone: 'violet' }),
          c1: link('compass', 'ap2Cost', { fromSide: 'r', toSide: 'l', fromShift: -14, mid: 0.36, labelAt: 0.70, label: 'JCS verify', tone: 'amber' }),
          h1: link('hearth', 'ap2Cost', { fromSide: 'l', toSide: 'r', fromShift: -14, mid: 0.36, labelAt: 0.70, label: 'JCS sign', tone: 'amber' }),
          c2: link('compass', 'splitCost', { fromSide: 'r', toSide: 'l', labelAt: 0.68, label: 'retry', tone: 'violet' }),
          h2: link('hearth', 'splitCost', { fromSide: 'l', toSide: 'r', labelAt: 0.68, label: 'void', tone: 'violet' }),
          c3: link('compass', 'termsCost', { fromSide: 'r', toSide: 'l', fromShift: 14, mid: 0.36, labelAt: 0.70, label: 'display', tone: 'pink' }),
          h3: link('hearth', 'termsCost', { fromSide: 'l', toSide: 'r', fromShift: 14, mid: 0.36, labelAt: 0.70, label: 'collect', tone: 'pink' }),
          pLink: link('clearsettle', 'hearth', { fromSide: 't', toSide: 'b', style: 'dashed', label: 'capture/void', tone: 'green' }),
        },
        [
          { path: ['c1'], kind: 'sig', rate: 0.55 },
          { path: ['c2'], kind: 'token', rate: 0.55 },
          { path: ['c3'], kind: 'ucp', rate: 0.55 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: AP2 mandates, split payments, and payment terms',
      body: [
        '<ul class="takeaways">'
          + '<li><b>AP2 lock &amp; JCS:</b> <code>dev.ucp.common.payment.ap2_mandate</code> locks checkout; Hearth &amp; Roam signs full JSON (minus <code>ap2</code>) via RFC 8785 <b>JCS canonicalization</b> into <code>ap2.merchant_authorization</code>.</li>'
          + '<li><b>Nested VDCs:</b> VaultPay issues Maya-signed SD-JWT+kb credentials: <code>ap2.checkout_mandate</code> (wrapping the signed checkout) and <code>payment_mandate</code> in <code>credential.token</code>.</li>'
          + '<li><b>Split payments:</b> <code>dev.ucp.common.payment.split_payments</code> checks <code>allowed_combinations</code>, allocates open/fixed amounts in array order, and voids partial holds atomically on decline.</li>'
          + '<li><b>Payment terms:</b> <code>dev.ucp.common.payment.terms</code> offers <code>terms[]</code> schedules, drops splits and immediate-only instruments on multi-schedule terms, enforces disclosures, and projects <code>accepted_term</code> onto <code>dev.ucp.shopping.order</code>.</li>'
          + '<li><b>Operational costs:</b> Weigh JCS key ops, partial-reversal retries, and post-purchase collection risk before enabling every extension.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Identity Linking &amp; Delegated OAuth 2.0</b>. Connecting a shopper’s merchant account cleanly via OAuth 2.0 discovery without password sharing.',
      },
      changes: [
        '+ AP2 · Splits · Terms hub & v2026-08-25 payment summary panel',
        '− AP2: JCS + Key Ops, Split: Void & Recovery, Terms: Collection Risk & Production cost matrix panel',
        '~ Instruments 1 or 2 → 1',
      ],
      metrics: { mandateOk: { v: 'VDC verified', tone: 'good' }, insts: 1, dueCents: 15000, defCents: 25000 },
      scene: scene(
        {
          maya: maya({ sub: 'grinder ordered' }),
          compass: compass({ sub: 'verifies + submits' }),
          vaultpay: vaultpay({ sub: 'VDC + bound tokens' }),
          hub: box(400, 206, 'AP2 · Splits · Terms', {
            icon: 'shield',
            tone: 'violet',
            sub: 'v2026-08-25 payment extensions',
            tags: [tag('VDC verified', 'green'), tag('15000c + 25000c', 'teal')],
          }),
          hearth: hearth(),
          clearsettle: clearsettle({ sub: '15000¢ + 25000¢' }),
          recapPanel: panel(400, 428, 'v2026-08-25 payment summary', [
            '+ AP2: JCS + locked VDC mandates',
            '+ Splits: priority order + void',
            '+ Terms: schedules + disclosures',
            '+ >1 schedule = 1 eligible inst',
          ]),
        },
        {
          ask: link('maya', 'compass', { fromSide: 'b', toSide: 't', label: 'delegated', tone: 'slate' }),
          mint: link('vaultpay', 'compass', { fromSide: 't', toSide: 'b', label: 'VDC + tok', tone: 'violet' }),
          toHub: link('compass', 'hub', { label: 'checkout + term', tone: 'blue' }),
          toBiz: link('hub', 'hearth', { label: 'order + auth', tone: 'orange' }),
          toPsp: link('hearth', 'clearsettle', { fromSide: 'b', toSide: 't', label: 'capture 15000¢', tone: 'green' }),
        },
        [
          { path: ['mint', 'toHub', 'toBiz'], kind: 'token', rate: 0.8 },
          { path: ['toPsp'], kind: 'sig', rate: 0.7 },
        ],
      ),
    },
  ],
};
