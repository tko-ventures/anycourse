import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Maya (Shopper), Compass (Platform), Hearth & Roam (Business / MoR),
// plus Checkout / Extension modules (icons and tones per notes/ucp/plan.md).
const maya = (o = {}) =>
  box(102, 86, 'Maya', { icon: 'user', tone: 'slate', sub: 'Kettle + Beans', ...o });

const compass = (o = {}) =>
  box(102, 224, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });

const hearth = (o = {}) =>
  box(704, 224, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business · MoR', ...o });

export default {
  id: 'discounts-loyalty-consent',
  title: 'Discounts, Loyalty & Buyer Consent',
  summary: 'Layering discount allocations, loyalty tiers and forecasts, and structured buyer consent on cart and checkout.',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'discCents', label: 'Discount cents', unit: '¢', better: 'higher' },
    { key: 'pts', label: 'Loyalty points', better: 'higher' },
    { key: 'gaps', label: 'Consent gaps', better: 'lower' },
    { key: 'totalCents', label: 'Checkout total', unit: '¢' },
  ],
  legend: ['ucp', 'profile', 'sig', 'fail'],
  goals: [
    { text: 'How dev.ucp.shopping.discount separates codes, applied rules, and non-blocking warnings', step: 3 },
    { text: 'How discount allocation, stacking priority, and request_constraints work', step: 4 },
    { text: 'How the loyalty extension models memberships, tiers, and earning forecasts', step: 5 },
    { text: 'How buyer consent structures purposes, segments, and source attribution', step: 8 },
    { text: 'How discounts, loyalty benefits, shipping, and consent compose into totals', step: 9 },
    { text: 'What pricing coupling and warning presentation trade-offs extensions introduce', step: 10 },
  ],
  quiz: [
    {
      q: 'Maya’s checkout applies <code>ROAST10</code> (<code>830</code> cents across her kettle and beans). Compass then sends <code>discounts: { codes: ["WINTER20"] }</code> in <code>PUT /checkout-sessions/{id}</code>, where <code>WINTER20</code> is expired. What happens?',
      options: [
        'Hearth &amp; Roam appends WINTER20 beside ROAST10 and halts checkout in incomplete status until cleared',
        'Hearth &amp; Roam replaces ROAST10 with WINTER20, removes the 830-cent discount, and emits a non-blocking warning',
        'Hearth &amp; Roam keeps ROAST10 active and rejects the entire PUT request with HTTP 400',
        'Compass must resend discounts.applied[] manually because the Business never clears old discounts',
      ],
      answer: 1,
      why: 'In <code>dev.ucp.shopping.discount</code>, <code>discounts.codes[]</code> uses full-replacement semantics while <code>discounts.applied[]</code> is server-only (<code>ucp_request: "omit"</code>). Sending only <code>["WINTER20"]</code> clears <code>ROAST10</code>, and the expired code produces a non-blocking <code>discount_code_expired</code> warning.',
    },
    {
      q: 'Compass passes <code>"com.hearthandroam.rewards"</code> inside <code>context.eligibility</code> before Maya authenticates, and Maya also asks to redeem a stored <code>2000</code>-point balance. What does <code>dev.ucp.common.loyalty</code> do?',
      options: [
        'It populates rewards[].redeem with -2000 and includes Maya’s raw unmasked account identifier immediately',
        'It blocks checkout creation until Catalog Search verifies Maya’s membership tier server-side',
        'It lets Compass write display_id and earning_forecast in the request so totals update locally',
        'It sets provisional: true without display_id, forecasts earned points, and leaves balance redemption to payment instruments',
      ],
      answer: 3,
      why: 'Unverified <code>context.eligibility</code> claims return <code>provisional: true</code> with <code>display_id</code> omitted until verified. The <code>loyalty</code> extension models membership tiers and <code>rewards[].earning_forecast</code>, whereas stored-value balance redemption belongs to negotiated payment instruments.',
    },
    {
      q: 'Hearth &amp; Roam advertises four consent purposes plus <code>marketing.email</code> and <code>marketing.sms</code> segments at <code>source: "business"</code> and <code>granted: false</code>. Maya opts into SMS marketing only. What must Compass send to confirm <code>buyer.consent</code>?',
      options: [
        'Every advertised purpose and segment key with its source preserved, setting granted: true and source: "platform" on SMS only',
        'Only the marketing.sms segment with granted: true, omitting untouched keys and echoing description strings',
        'Both marketing and marketing.email set to source: "platform" so the parent purpose overrides defaults',
        'Maya’s previously captured source: "platform" choices copied from an earlier merchant checkout',
      ],
      answer: 0,
      why: 'On confirmation, Platforms must submit every advertised key with <code>granted</code> and <code>source</code> (omitting response-only <code>description</code> and <code>links</code>), setting <code>source: "platform"</code> only for choices the buyer stated at this Business.',
    },
    {
      q: 'Maya’s composed checkout totals <code>8300</code> cents subtotal, <code>-830</code> cents <code>items_discount</code> (<code>ROAST10</code>), <code>-500</code> cents order-level <code>discount</code> (Gold perk), and <code>700</code> cents shipping (<code>7670</code> cents total), with SMS consent <code>granted: true</code> and no <code>buyer.phone_number</code>. What happens on <code>complete_checkout</code>?',
      options: [
        'Checkout finishes at 7670 cents because all buyer_consent messages stay non-blocking warnings through completion',
        'Hearth &amp; Roam flips -830 and -500 to positive numbers in totals[] so ClearSettle settles 7670 cents',
        'Hearth &amp; Roam blocks completion because missing_consent_data is an unmet data dependency until phone_number arrives',
        'Compass submits the cached 7670-cent total directly and adds buyer.phone_number in a post-order webhook',
      ],
      answer: 2,
      why: 'During cart and checkout updates, missing consent data triggers a non-blocking <code>missing_consent_data</code> warning. On <code>complete_checkout</code>, however, Businesses must not transition to <code>completed</code> while a confirmed consent choice has unmet dependencies.',
    },
  ],
  steps: [
    {
      short: 'Base checkout',
      chapter: 'setup',
      title: 'Base checkout computes an 8300¢ subtotal with zero extensions',
      body: [
        'Maya checks out at Hearth &amp; Roam with a Pour-Over Kettle (<code>6500</code> cents) and <code>250 g</code> of Whole-Bean Coffee (<code>1800</code> cents).',
        'Under base <code>dev.ucp.shopping.checkout</code>, <code>totals[]</code> computes an <code>8300</code>-cent subtotal and <code>8300</code>-cent total with <code>0</code> cents discount, <code>0</code> loyalty points, and <code>0</code> consent gaps.',
        'Maya also holds a promo code, a Gold loyalty membership, and privacy preferences that core checkout does not model alone.',
      ],
      callout: {
        kind: 'insight',
        text: 'Three <code>v2026-08-25</code> extensions layer pricing, loyalty, and privacy onto Cart and Checkout without bloating core schemas.',
      },
      metrics: { discCents: 0, pts: 0, gaps: 0, totalCents: 8300 },
      scene: scene(
        {
          maya: maya(),
          compass: compass({ sub: 'base checkout' }),
          baseChk: box(398, 224, 'Base Checkout', {
            icon: 'service',
            tone: 'orange',
            sub: 'dev.ucp.shopping.checkout',
            tags: [tag('8300¢ subtotal', 'orange')],
          }),
          hearth: hearth({ sub: '8300¢ total' }),
          basePanel: panel(400, 405, 'Base checkout totals[]', [
            '  line_items[0]: Kettle    6500c',
            '  line_items[1]: Beans     1800c',
            '> subtotal: 8300c · total: 8300c',
            '# no discount, loyalty, consent',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'checkout', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toBase: link('compass', 'baseChk', { label: 'POST', tone: 'blue' }),
          toBiz: link('baseChk', 'hearth', { label: '8300c', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['ask', 'toBase', 'toBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Silent drop',
      chapter: 'problem',
      title: 'Ad-hoc promo fields drop expired codes without a reason',
      body: [
        'Maya asks Compass to apply <code>ROAST10</code> (10% off items) plus <code>WINTER20</code>, a seasonal promo code that expired yesterday.',
        'Without <code>dev.ucp.shopping.discount</code>, Compass passes an untyped <code>promo_codes</code> list. Hearth &amp; Roam deducts <code>830</code> cents for <code>ROAST10</code>, lowering the total to <code>7470</code> cents.',
        'However, <code>WINTER20</code> vanishes silently with zero explanation. Worse, scalar totals cannot separate code-based promos from automatic merchant discounts.',
      ],
      callout: {
        kind: 'warn',
        text: 'Silently dropping an expired promo code leaves Maya confused why her expected savings never appeared in the total.',
      },
      changes: [
        '+ Ad-hoc Promo Hack, WINTER20 & Silent drop panel',
        '− Base Checkout & Base checkout totals[] panel',
        '~ Discount cents 0 → 830',
        '~ Checkout total 8300 → 7470',
      ],
      metrics: { discCents: { v: 830, tone: 'warn' }, pts: 0, gaps: 0, totalCents: 7470 },
      scene: scene(
        {
          maya: maya({ sub: 'ROAST10 + WINTER20' }),
          compass: compass({ sub: 'untyped codes' }),
          dropBox: box(398, 86, 'WINTER20', {
            icon: 'alert',
            tone: 'red',
            state: 'down',
            sub: 'dropped · no warning',
          }),
          promoHack: box(398, 224, 'Ad-hoc Promo Hack', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: 'promo_codes[] untyped',
            tags: [tag('no code vs auto', 'red')],
          }),
          hearth: hearth({ sub: '7470¢ (-830¢)' }),
          hackPanel: panel(400, 405, 'Silent drop & missing split', [
            '! sent: ["ROAST10", "WINTER20"]',
            '! discount_total: -830c (opaque)',
            '! WINTER20 vanished with 0 msgs',
            '! mixes codes + automatic rules',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: '2 codes', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendHack: link('compass', 'promoHack', { label: 'promo_codes', tone: 'blue' }),
          failDrop: link('promoHack', 'dropBox', { label: 'silent drop', fromSide: 't', toSide: 'b', style: 'fail' }),
          hitBiz: link('promoHack', 'hearth', { label: 'ROAST10: 830c', tone: 'orange', heads: 'both' }),
        },
        [
          { path: ['ask', 'sendHack', 'hitBiz'], kind: 'ucp', rate: 0.7 },
          { path: ['sendHack', 'failDrop'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Discount ext',
      chapter: 'solution',
      title: 'dev.ucp.shopping.discount separates codes, applied rules, and warnings',
      body: [
        'Negotiating <code>dev.ucp.shopping.discount</code> extends both <code>dev.ucp.shopping.cart</code> and <code>dev.ucp.shopping.checkout</code> with a structured <code>discounts</code> object.',
        'Platforms submit case-insensitive <code>discounts.codes[]</code> using full-replacement semantics: sending a new array overwrites prior codes, and <code>[]</code> clears them. Businesses own response-only <code>discounts.applied[]</code> (<code>ucp_request: "omit"</code>).',
        'Hearth &amp; Roam echoes both submitted codes and records <code>ROAST10</code> (plus any <code>automatic: true</code> discounts omitting <code>code</code>) in <code>applied[]</code>. It emits a non-blocking <code>discount_code_expired</code> warning for <code>WINTER20</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Rejected promo codes (such as <code>discount_code_expired</code> or <code>discount_code_combination_disallowed</code> ) stay in <code>codes[]</code> and use non-blocking <code>type: "warning"</code> messages.',
      },
      changes: [
        '+ Discount Ext, messages[] Warning & discounts + warning message panel',
        '− Ad-hoc Promo Hack, WINTER20 & Silent drop panel',
        '~ Discount cents highlights 830¢ as valid',
      ],
      metrics: { discCents: { v: 830, tone: 'good' }, pts: 0, gaps: 0, totalCents: 7470 },
      scene: scene(
        {
          maya: maya({ sub: 'sees expiry note' }),
          compass: compass({ sub: 'codes: full replace' }),
          msgWarn: box(398, 86, 'messages[] Warning', {
            icon: 'bell',
            tone: 'amber',
            sub: 'discount_code_expired',
            tags: [tag('non-blocking', 'green')],
          }),
          discExt: box(398, 224, 'Discount Ext', {
            icon: 'layers',
            tone: 'teal',
            sub: 'dev.ucp.shopping.discount',
            tags: [tag('codes[] vs applied[]', 'teal')],
          }),
          hearth: hearth({ sub: 'applied[0]: 830¢' }),
          discPanel: panel(400, 405, 'discounts + warning message', [
            '> codes: ["ROAST10", "WINTER20"]',
            '+ applied[0]: ROAST10 (830c)',
            '+ automatic: true omits code',
            '! warn: discount_code_expired',
            '# path: $.discounts.codes[1]',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: '2 codes', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendCodes: link('compass', 'discExt', { label: 'codes[]', tone: 'blue' }),
          emitWarn: link('discExt', 'msgWarn', { label: 'warning', fromSide: 't', toSide: 'b', tone: 'amber' }),
          applyDisc: link('discExt', 'hearth', { label: 'applied[] 830c', tone: 'teal', heads: 'both' }),
        },
        [
          { path: ['ask', 'sendCodes', 'applyDisc'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
          { path: ['sendCodes', 'emitWarn'], kind: 'profile', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Allocations',
      chapter: 'technique',
      title: 'Discount allocations, stacking priority, and locked request_constraints',
      body: [
        'A <span class="term">discount allocation</span> records the exact minor-unit amount an applied discount deducts from a specific JSONPath target like <code>$.line_items[0]</code>. Their amounts must sum to <code>applied_discount.amount</code>.',
        'Here <code>ROAST10</code> uses <code>method: "each"</code> (per item, versus proportional <code>"across"</code>) at <code>priority: 1</code>. It allocates <code>650</code> cents to the kettle and <code>180</code> cents to beans (<code>650 + 180 = 830</code>).',
        'Notice the sign rule: <code>applied[].amount</code> is positive (<code>830</code>), whereas <code>totals[]</code> uses negative <code>items_discount</code> (<code>-830</code>) or order-level <code>discount</code>. Meanwhile, <code>ucp.request_constraints</code> locks negotiated <code>ROAST10</code> in <code>codes[]</code>.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>ucp.request_constraints</code> prevents Compass from dropping a locked promo code on full-replacement <code>PUT</code> calls, while Business rules stay authoritative.',
      },
      changes: [
        '+ Allocation Engine, request_constraints & allocations[] & constraints panel',
        '− Discount Ext, messages[] Warning & discounts + warning message panel',
      ],
      metrics: { discCents: 830, pts: 0, gaps: 0, totalCents: 7470 },
      scene: scene(
        {
          maya: maya({ sub: '-650c · -180c' }),
          compass: compass({ sub: 'preflights lock' }),
          rcBox: box(398, 86, 'request_constraints', {
            icon: 'lock',
            tone: 'amber',
            sub: 'const ["ROAST10"]',
            tags: [tag('locks $.discounts.codes', 'amber')],
          }),
          allocBox: box(398, 224, 'Allocation Engine', {
            icon: 'split',
            tone: 'teal',
            sub: 'each | across · priority',
            tags: [tag('650c + 180c = 830c', 'green')],
          }),
          hearth: hearth({ sub: 'items_discount: -830¢' }),
          allocPanel: panel(400, 405, 'allocations[] & constraints', [
            '+ priority: 1 · method: "each"',
            '+ $.line_items[0]: 650c (kettle)',
            '+ $.line_items[1]: 180c (beans)',
            '> totals: items_discount = -830c',
            '> ucp.request_constraints: ROAST10',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'item breakdown', fromSide: 'b', toSide: 't', tone: 'slate' }),
          emitLock: link('hearth', 'rcBox', { label: 'locks ROAST10', fromSide: 't', toSide: 'r', tone: 'amber', labelAt: 0.62 }),
          preflight: link('rcBox', 'compass', { label: 'preflight', fromSide: 'l', toSide: 'r', toShift: -12, mid: 0.45, labelAt: 0.5, style: 'dashed', tone: 'amber' }),
          putAlloc: link('compass', 'allocBox', { label: 'PUT valid', fromShift: 10, tone: 'blue' }),
          runAlloc: link('allocBox', 'hearth', { label: '-830c items', tone: 'teal', heads: 'both' }),
        },
        [
          { path: ['emitLock', 'preflight'], kind: 'sig', rate: 0.7 },
          { path: ['ask', 'putAlloc', 'runAlloc'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Loyalty tiers',
      chapter: 'technique',
      title: 'The loyalty extension shares member tiers across catalog, cart, and checkout',
      body: [
        'Next, Compass adds Maya’s Hearth &amp; Roam membership. The <span class="term">loyalty extension</span> (<code>dev.ucp.common.loyalty</code>) surfaces recognized memberships, active tiers, tier benefits, and reward earning forecasts across <code>catalog.search</code>, <code>catalog.lookup</code>, <code>cart</code>, and <code>checkout</code>.',
        'The response-only <code>loyalty</code> map (<code>ucp_request: "omit"</code>) uses reverse-domain keys matching accepted <code>context.eligibility</code> claims (such as <code>com.hearthandroam.rewards</code>).',
        'Each membership holds required <code>id</code>, <code>name</code>, and <code>provisional</code> plus optional <code>tiers[].benefits[]</code>. Masked <code>display_id</code> (<code>"****5678"</code>) appears only when <code>provisional: false</code>, protecting member privacy.',
      ],
      callout: {
        kind: 'tip',
        text: 'Unverified <code>context.eligibility</code> claims set <code>provisional: true</code> with <code>display_id</code> omitted and fail with recoverable <code>eligibility_invalid</code> if verification fails.',
      },
      changes: [
        '+ dev.ucp.common.loyalty zone, Catalog + Cart, Checkout Loyalty & loyalty map & Gold tier panel',
        '− Allocation Engine, request_constraints & allocations[] & constraints panel',
      ],
      metrics: { discCents: 830, pts: 0, gaps: 0, totalCents: 7470 },
      scene: scene(
        {
          maya: maya({ sub: 'Rewards Gold member' }),
          compass: compass({ sub: 'claims eligibility' }),
          loyZone: zone(398, 180, 256, 250, 'dev.ucp.common.loyalty', {
            tone: 'teal',
            sub: '4 surfaces',
          }),
          catNode: box(398, 116, 'Catalog + Cart', {
            icon: 'search',
            tone: 'blue',
            sub: 'search · lookup · cart',
          }),
          chkNode: box(398, 224, 'Checkout Loyalty', {
            icon: 'service',
            tone: 'teal',
            sub: 'Gold · ****5678',
            tags: [tag('provisional: false', 'green')],
          }),
          hearth: hearth({ sub: 'verifies membership' }),
          loyPanel: panel(400, 414, 'loyalty map & Gold tier', [
            '+ key: "com.hearthandroam.rewards"',
            '+ id + name + provisional: false',
            '+ display_id: "****5678" (masked)',
            '+ tiers[0]: Gold (benefits[])',
            '# raw member IDs never exposed',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'member ID', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toCat: link('compass', 'catNode', { label: 'browse + cart', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, labelAt: 0.45, tone: 'blue' }),
          toChk: link('compass', 'chkNode', { label: 'eligibility', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, labelAt: 0.45, tone: 'teal' }),
          catBiz: link('catNode', 'hearth', { label: 'tiers', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.65, labelAt: 0.55, tone: 'blue', heads: 'both' }),
          chkBiz: link('chkNode', 'hearth', { label: 'verified', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.65, labelAt: 0.55, tone: 'teal', heads: 'both' }),
        },
        [
          { path: ['ask', 'toCat', 'catBiz'], kind: 'profile', bounce: true, back: 'profile', rate: 0.7 },
          { path: ['toChk', 'chkBiz'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Earn & perks',
      chapter: 'technique',
      title: 'Earning forecasts, monetary perks, and payment-instrument redemption',
      body: [
        'Hearth &amp; Roam populates <code>rewards[]</code> on Maya’s Gold entry with currency <code>RoastPoints</code> (<code>RPT</code>, <code>decimal_places: 0</code>). Its <code>earning_forecast</code> previews <code>70</code> points (<code>40 + 30 = 70</code> via <code>breakdown[]</code> linked by <code>benefit_id</code>).',
        'Gold perks also apply through <code>totals[]</code> and <code>discounts.applied[]</code> with <code>eligibility: "com.hearthandroam.rewards"</code>, deducting <code>500</code> cents (<code>7470 - 500 = 6970</code> cents; total discount <code>1330</code> cents). Ineligible perks emit warning <code>membership_benefit_ineligible</code>.',
        'Per <code>loyalty.md</code>, stored point-balance redemption itself is modeled by payment instruments, not fields inside <code>loyalty</code>.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>loyalty</code> previews point earnings and tier context; monetary perks use <code>discounts.applied[].eligibility</code>, and stored balances tender via payment handlers.',
      },
      changes: [
        '+ earning_forecast, Member Benefit & rewards[] & member discounts panel',
        '− dev.ucp.common.loyalty zone, Catalog + Cart, Checkout Loyalty & loyalty map & Gold tier panel',
        '~ Discount cents 830 → 1330',
        '~ Loyalty points 0 → 70',
        '~ Checkout total 7470 → 6970',
      ],
      metrics: {
        discCents: { v: 1330, tone: 'good' },
        pts: { v: 70, tone: 'good' },
        gaps: 0,
        totalCents: 6970,
      },
      scene: scene(
        {
          maya: maya({ sub: 'earns 70 RPT' }),
          compass: compass({ sub: 'shows earn + perk' }),
          earnBox: box(398, 92, 'earning_forecast', {
            icon: 'chart',
            tone: 'teal',
            sub: '70 RPT (40 base + 30 Gold)',
            tags: [tag('benefit_id linked', 'green')],
          }),
          perkBox: box(398, 224, 'Member Benefit', {
            icon: 'card',
            tone: 'orange',
            sub: 'Gold $5 perk -> -500¢',
            tags: [tag('stored pts = payment', 'violet')],
          }),
          hearth: hearth({ sub: '6970¢ · +70 RPT' }),
          earnPanel: panel(400, 405, 'rewards[] & member discounts', [
            '+ rewards[0].currency: RPT (dp 0)',
            '+ earning_forecast: 70 (40 + 30)',
            '+ applied[1]: -500c (eligibility)',
            '# point balance -> payment handler',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'Gold perks', fromSide: 'b', toSide: 't', tone: 'slate' }),
          claimPerk: link('compass', 'perkBox', { label: 'eligibility', fromShift: 10, labelAt: 0.48, tone: 'blue' }),
          applyPerk: link('perkBox', 'hearth', { label: '-500c discount', tone: 'orange', heads: 'both' }),
          bizForecast: link('hearth', 'earnBox', { label: '70 RPT', fromSide: 't', toSide: 'r', tone: 'teal', labelAt: 0.62 }),
          showEarn: link('earnBox', 'compass', { label: 'breakdown[]', fromSide: 'l', toSide: 'r', toShift: -12, mid: 0.45, labelAt: 0.5, tone: 'teal' }),
        },
        [
          { path: ['ask', 'claimPerk', 'applyPerk'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 },
          { path: ['bizForecast', 'showEarn'], kind: 'profile', rate: 0.75 },
        ],
      ),
    },
    {
      short: 'Privacy flags',
      chapter: 'problem',
      title: 'Ad-hoc privacy flags create GDPR and CCPA compliance blind spots',
      body: [
        'Before placing the order, Compass sends an untyped custom field <code>"marketing_ok": true</code> so Hearth &amp; Roam knows whether to contact Maya.',
        'Ad-hoc booleans break across regions and merchants because they omit data-sharing opt-outs and blur email versus SMS channels. They also hide whether a flag came from a merchant default or Maya’s explicit choice.',
        'Those ambiguities open <code>2</code> compliance gaps around marketing scope and third-party data sharing.',
      ],
      callout: {
        kind: 'warn',
        text: 'Guessing privacy choices from an untyped <code>marketing_ok</code> flag violates data minimization and cannot distinguish defaults from consent.',
      },
      changes: [
        '+ Untyped Privacy Flag, Compliance Blind Spots & Why ad-hoc flags break compliance panel',
        '− earning_forecast, Member Benefit & rewards[] & member discounts panel',
        '~ Consent gaps 0 → 2',
      ],
      metrics: { discCents: 1330, pts: 70, gaps: { v: 2, tone: 'bad' }, totalCents: 6970 },
      scene: scene(
        {
          maya: maya({ sub: 'email OK, no SMS' }),
          compass: compass({ sub: 'marketing_ok: true' }),
          gapBox: box(398, 86, 'Compliance Blind Spots', {
            icon: 'shield',
            tone: 'red',
            state: 'down',
            sub: 'no channel · no sale_or_sharing',
          }),
          flagHack: box(398, 224, 'Untyped Privacy Flag', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: '"marketing_ok": true',
            tags: [tag('2 consent gaps', 'red')],
          }),
          hearth: hearth({ sub: 'cannot prove consent' }),
          privHackPanel: panel(400, 405, 'Why ad-hoc flags break compliance', [
            '! payload: {"marketing_ok": true}',
            '! blurs email vs SMS channels',
            '! hides business default vs buyer',
            '! omits CCPA sale_or_sharing state',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'email only', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendFlag: link('compass', 'flagHack', { label: 'marketing_ok', tone: 'blue' }),
          failGap: link('flagHack', 'gapBox', { label: '2 gaps', fromSide: 't', toSide: 'b', style: 'fail' }),
          badPriv: link('flagHack', 'hearth', { label: 'untyped', style: 'fail' }),
        },
        [
          { path: ['ask', 'sendFlag', 'badPriv'], kind: 'fail', rate: 0.85 },
          { path: ['sendFlag', 'failGap'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Buyer consent',
      chapter: 'solution',
      title: 'dev.ucp.shopping.buyer_consent structures purposes, segments, and sources',
      body: [
        'Hearth &amp; Roam enables <code>dev.ucp.shopping.buyer_consent</code>, placing <span class="term">buyer consent</span> inside <code>cart.buyer.consent</code> and <code>checkout.buyer.consent</code> as a two-level map recording per-purpose privacy choices and their origin.',
        'Top-level reverse-domain purpose keys pair UCP’s <code>dev.ucp.*</code> prefix with <code>consent.analytics</code>, <code>consent.preferences</code>, <code>consent.marketing</code>, and <code>consent.sale_or_sharing</code>, plus one-level channel segments <code>consent.marketing.email</code> and <code>consent.marketing.sms</code> where segment overrides win.',
        'Businesses advertise defaults with <code>source: "business"</code> plus response-only <code>description</code> and <code>links</code> (<code>ucp_request: "omit"</code>). Platforms confirm every advertised key, setting <code>source: "platform"</code> only for buyer-stated choices, closing gaps to <code>0</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Never drop untouched keys when confirming <code>buyer.consent</code>, and never copy <code>source: "platform"</code> from another Business’s session.',
      },
      changes: [
        '+ Buyer Consent Ext, Advertise -> Confirm & buyer.consent{} structure panel',
        '− Untyped Privacy Flag, Compliance Blind Spots & Why ad-hoc flags break compliance panel',
        '~ Consent gaps 2 → 0',
      ],
      metrics: { discCents: 1330, pts: 70, gaps: { v: 0, tone: 'good' }, totalCents: 6970 },
      scene: scene(
        {
          maya: maya({ sub: 'email · no sale' }),
          compass: compass({ sub: 'echoes all keys' }),
          advConf: box(398, 86, 'Advertise -> Confirm', {
            icon: 'file',
            tone: 'teal',
            sub: 'source: business | platform',
            tags: [tag('description: omit on req', 'teal')],
          }),
          consentBox: box(398, 224, 'Buyer Consent Ext', {
            icon: 'shield',
            tone: 'amber',
            sub: 'buyer.consent{} · 0 gaps',
            tags: [tag('4 purposes + segments', 'green')],
          }),
          hearth: hearth({ sub: 'stores consent proof' }),
          consentPanel: panel(400, 405, 'buyer.consent{} structure', [
            '+ ...analytics / ...preferences',
            '+ ...sale_or_sharing: false',
            '+ ...marketing -> .email (wins)',
            '+ confirm sends granted + source',
            '# omits response-only desc/links',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'privacy picks', fromSide: 'b', toSide: 't', tone: 'slate' }),
          bizAdv: link('hearth', 'advConf', { label: 'advertise', fromSide: 't', toSide: 'r', tone: 'teal', labelAt: 0.62 }),
          toPlat: link('advConf', 'compass', { label: 'defaults', fromSide: 'l', toSide: 'r', toShift: -12, mid: 0.45, labelAt: 0.5, tone: 'blue' }),
          sendConf: link('compass', 'consentBox', { label: 'confirm all', fromShift: 10, tone: 'blue' }),
          saveConf: link('consentBox', 'hearth', { label: '0 gaps', tone: 'amber', heads: 'both' }),
        },
        [
          { path: ['bizAdv', 'toPlat'], kind: 'profile', rate: 0.7 },
          { path: ['ask', 'sendConf', 'saveConf'], kind: 'sig', bounce: true, back: 'ucp', rate: 0.85 },
        ],
      ),
    },
    {
      short: 'Totals math',
      chapter: 'technique',
      title: 'Composing discounts, loyalty perks, shipping, and consent into totals',
      body: [
        'Maya adds Standard shipping (<code>700</code> cents) and sends her confirmed <code>buyer.consent</code> alongside <code>ROAST10</code> and her verified Gold loyalty claim.',
        'Hearth &amp; Roam composes all active extensions into one authoritative <code>totals[]</code> receipt. From the <code>8300</code>-cent subtotal, it deducts <code>830</code> cents <code>items_discount</code> (<code>ROAST10</code>) and <code>500</code> cents order <code>discount</code> (Gold perk), leaving <code>6970</code> cents (<code>8300 - 1330 = 6970</code>).',
        'Adding <code>700</code> cents fulfillment brings checkout to <code>7670</code> cents exact (<code>6970 + 700 = 7670</code>), with <code>70</code> RoastPoints forecasted and <code>0</code> consent gaps.',
      ],
      callout: {
        kind: 'insight',
        text: '<code>discounts.applied[]</code> keeps positive amounts (<code>830</code>, <code>500</code>) for attribution while <code>totals[]</code> records signed deductions (<code>-830</code>, <code>-500</code>).',
      },
      changes: [
        '+ Composed Checkout zone, 3 Extensions + Shipping, totals[] Ledger & Authoritative totals[] receipt panel',
        '− Buyer Consent Ext, Advertise -> Confirm & buyer.consent{} structure panel',
        '~ Checkout total 6970 → 7670',
      ],
      metrics: { discCents: 1330, pts: 70, gaps: 0, totalCents: 7670 },
      scene: scene(
        {
          maya: maya({ sub: 'reviews 7670¢ receipt' }),
          compass: compass({ sub: 'renders totals[]' }),
          compZone: zone(398, 180, 266, 250, 'Composed Checkout', {
            tone: 'orange',
            sub: '7670¢ exact',
          }),
          extStack: box(398, 116, '3 Extensions + Shipping', {
            icon: 'layers',
            tone: 'teal',
            sub: 'discount · loyalty · consent',
          }),
          totalsBox: box(398, 226, 'totals[] Ledger', {
            icon: 'table',
            tone: 'green',
            sub: '8300 - 1330 + 700 = 7670¢',
            tags: [tag('70 RPT · 0 gaps', 'green')],
          }),
          hearth: hearth({ sub: 'total: 7670¢' }),
          mathPanel: panel(400, 414, 'Authoritative totals[] receipt', [
            '  subtotal:       8300c',
            '+ items_discount: -830c (ROAST10)',
            '+ discount:       -500c (Gold)',
            '+ fulfillment:    +700c (Ship)',
            '> total:          7670c (70 RPT)',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'check total', fromSide: 'b', toSide: 't', tone: 'slate' }),
          sendAll: link('compass', 'extStack', { label: 'PUT all', fromSide: 'r', toSide: 'l', mid: 0.35, labelAt: 0.4, tone: 'blue' }),
          toLedger: link('extStack', 'totalsBox', { label: 'recompute', fromSide: 'b', toSide: 't', tone: 'teal' }),
          saveTotal: link('totalsBox', 'hearth', { label: '7670c exact', fromSide: 'r', toSide: 'l', mid: 0.65, labelAt: 0.58, tone: 'green', heads: 'both' }),
        },
        [{ path: ['ask', 'sendAll', 'toLedger', 'saveTotal'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Pricing coupling, warning UX, and consent data dependencies',
      body: [
        'Layering promos, loyalty perks, and locked <code>request_constraints</code> tightens merchant pricing-engine coupling. Every cart or code mutation forces full server recalculation across <code>priority</code>, <code>each</code>/<code>across</code> allocations, and taxes.',
        'Platforms also take on strict presentation duties. Compass must surface <code>discount_code_*</code> and <code>membership_benefit_ineligible</code> warnings cleanly rather than hiding them, while resolving <code>provisional: true</code> claims before completion.',
        'Consent adds data dependencies too: opting into SMS marketing without <code>buyer.phone_number</code> warns <code>missing_consent_data</code> during updates and blocks <code>complete_checkout</code>.',
      ],
      callout: {
        kind: 'warn',
        text: 'Never compute stacked promo math locally or ignore <code>missing_consent_data</code>: only the Business calculates authoritative totals and validates completion gates.',
      },
      changes: [
        '+ Coupling & UX zone, Coupled Pricing Engine, Warnings & Consent Gate & Extension stacking trade-offs panel',
        '− Composed Checkout zone, 3 Extensions + Shipping, totals[] Ledger & Authoritative totals[] receipt panel',
      ],
      metrics: { discCents: 1330, pts: 70, gaps: 0, totalCents: 7670 },
      scene: scene(
        {
          maya: maya({ sub: 'sees warnings clearly' }),
          compass: compass({ sub: 'surfaces warnings' }),
          coupleZone: zone(398, 180, 266, 250, 'Coupling & UX', {
            tone: 'amber',
            sub: 'trade-offs',
          }),
          coupleBox: box(398, 116, 'Coupled Pricing Engine', {
            icon: 'merge',
            tone: 'amber',
            sub: 'stacking + request_constraints',
          }),
          warnGate: box(398, 226, 'Warnings & Consent Gate', {
            icon: 'shield',
            tone: 'red',
            sub: 'missing_consent_data blocks',
            tags: [tag('show warnings', 'amber')],
          }),
          hearth: hearth({ sub: 'recomputes every PUT' }),
          tradePanel: panel(400, 414, 'Extension stacking trade-offs', [
            '! stacked priority couples pricing',
            '! request_constraints: advisory',
            '! rejected codes -> show warnings',
            '! SMS consent needs phone_number',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'edits cart', fromSide: 'b', toSide: 't', tone: 'slate' }),
          reqStack: link('compass', 'coupleBox', { label: 'PUT update', fromSide: 'r', toSide: 'l', fromShift: -10, mid: 0.35, labelAt: 0.42, tone: 'blue' }),
          checkGate: link('compass', 'warnGate', { label: 'deps?', fromSide: 'r', toSide: 'l', fromShift: 10, mid: 0.35, labelAt: 0.42, tone: 'amber' }),
          bizStack: link('coupleBox', 'hearth', { label: 'recalc', fromSide: 'r', toSide: 'l', toShift: -10, mid: 0.65, labelAt: 0.58, tone: 'orange', heads: 'both' }),
          gateFail: link('warnGate', 'hearth', { label: 'no phone', fromSide: 'r', toSide: 'l', toShift: 10, mid: 0.65, labelAt: 0.58, style: 'fail' }),
        },
        [
          { path: ['ask', 'reqStack', 'bizStack'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 },
          { path: ['checkGate', 'gateFail'], kind: 'fail', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: discounts, loyalty, and buyer consent in checkout',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Discounts extension:</b> <code>discounts.codes[]</code> uses full replacement (<code>[]</code> clears), <code>discounts.applied[]</code> stays Business-owned, and invalid codes emit non-blocking warnings like <code>discount_code_expired</code>.</li>'
          + '<li><b>Allocations &amp; constraints:</b> <code>allocations[]</code> sum to positive <code>applied[].amount</code>, <code>totals[]</code> deducts negative <code>items_discount</code> and <code>discount</code>, and <code>request_constraints</code> locks negotiated codes.</li>'
          + '<li><b>Loyalty extension:</b> <code>dev.ucp.common.loyalty</code> spans catalog search, lookup, cart, and checkout with reverse-DNS keys, masked <code>display_id</code> when verified, <code>tiers[]</code>, and <code>earning_forecast</code>.</li>'
          + '<li><b>Buyer consent:</b> <code>buyer.consent</code> models reverse-DNS purposes and one-level segments with <code>source</code> (<code>business</code> vs <code>platform</code>), full-key confirm echoes, and dependency gates.</li>'
          + '<li><b>Totals &amp; coupling:</b> Composing extensions yields exact minor-unit totals (<code>7670</code> cents) via server recalculation and explicit warning UX.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>Purchase Options, Subscriptions &amp; Return Policies (Draft)</b>. Recurring subscription cadences and machine-readable return terms in UCP draft.',
      },
      changes: [
        '+ Extended Checkout hub & v2026-08-25 extension checklist panel',
        '− Coupling & UX zone, Coupled Pricing Engine, Warnings & Consent Gate & Extension stacking trade-offs panel',
      ],
      metrics: {
        discCents: { v: 1330, tone: 'good' },
        pts: { v: 70, tone: 'good' },
        gaps: { v: 0, tone: 'good' },
        totalCents: 7670,
      },
      scene: scene(
        {
          maya: maya({ sub: '7670¢ · 70 RPT' }),
          compass: compass({ sub: 'warnings + confirm' }),
          chkSummary: box(398, 224, 'Extended Checkout', {
            icon: 'layers',
            tone: 'green',
            sub: 'discount · loyalty · consent',
            tags: [tag('7670¢ exact', 'green'), tag('0 gaps', 'green')],
          }),
          hearth: hearth({ sub: 'MoR · ready' }),
          recapPanel: panel(400, 405, 'v2026-08-25 extension checklist', [
            '+ discount: codes[] vs applied[]',
            '+ allocs + request_constraints',
            '+ loyalty: tier + earning_forecast',
            '+ consent: purposes + segments',
            '+ 8300 - 830 - 500 + 700 = 7670c',
          ]),
        },
        {
          ask: link('maya', 'compass', { label: 'place order', fromSide: 'b', toSide: 't', tone: 'slate' }),
          toExt: link('compass', 'chkSummary', { label: 'PUT + confirm', tone: 'blue' }),
          toHearth: link('chkSummary', 'hearth', { label: '7670c · 70 RPT', tone: 'green', heads: 'both' }),
        },
        [{ path: ['ask', 'toExt', 'toHearth'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.85 }],
      ),
    },
  ],
};
