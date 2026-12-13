import { box, zone, panel, link, tag, scene } from '../../../engine/kit.js';

// Cast: Compass (Platform), Hearth & Roam (Business), and the four shared UCP primitives
// acting across Maya's coffee-bean checkout (fixed icons/tones per notes/ucp/plan.md).
const compass = (o = {}) => box(90, 175, 'Compass', { icon: 'globe', tone: 'blue', sub: 'Platform', ...o });
const hearth = (o = {}) => box(710, 175, 'Hearth & Roam', { icon: 'cart', tone: 'orange', sub: 'Business', ...o });

export default {
  id: 'constraints-actions-policies',
  title: 'Primitives: Constraints, Actions, Policies & Units',
  summary: 'Cross-cutting UCP primitives: sale-basis units, request_constraints, actions{}, and declarative policies[].',
  minutes: 11,
  level: 'intermediate',
  metrics: [
    { key: 'retries', label: 'Wasted retries', better: 'lower' },
    { key: 'centErr', label: 'Rounding drift', unit: '¢', better: 'lower' },
    { key: 'actions', label: 'Pending actions' },
    { key: 'policyOk', label: 'Policy clear' },
  ],
  legend: ['ucp', 'profile', 'sig', 'fail'],
  goals: [
    { text: 'Why integer cents and sale basis units prevent rounding drift', step: 3 },
    { text: 'How request_constraints lets Platforms preflight rules locally', step: 5 },
    { text: 'How horizontal actions isolate extension work with trust boundaries', step: 7 },
    { text: 'How declarative policies resolve precedence and disclosures', step: 9 },
    { text: 'Why preflight and policies stay advisory under Business authority', step: 10 },
  ],
  quiz: [
    {
      q: 'Hearth & Roam lists whole-bean coffee at <code>7200</code> cents per kg with <code>unit: "KGM"</code>, <code>scale: 3</code>, <code>increment: 50</code>, and <code>display_text: "kg"</code>. Compass sends <code>quantity: 275</code>. What does the UCP spec say?',
      options: [
        'Compass must convert 275 into 0.275 float kg first so Hearth & Roam can round to 50-gram bins',
        'Hearth & Roam may accept, revise, or reject the off-increment request rather than silently reinterpreting it',
        'Hearth & Roam rejects the payload as schema-invalid because increment is a hard numeric representation bound',
        'Compass fails unit-identity matching unless its local display_text string exactly matches Hearth & Roam’s',
      ],
      answer: 1,
      why: 'In UCP, <code>increment</code> is advisory merchandising policy, not a representational bound: Hearth & Roam may accept, revise, or reject off-increment requests with a recoverable outcome, and must never silently reinterpret <code>quantity</code>. Unit identity depends only on <code>(unit, effective scale)</code>, never <code>display_text</code>.',
    },
    {
      q: 'Hearth & Roam’s checkout response emits root <code>ucp.request_constraints</code> locking <code>discounts.codes</code> to <code>["ROAST10"]</code>. Compass passes local preflight, yet Hearth & Roam rejects the update because <code>ROAST10</code> just expired. Why?',
      options: [
        'Preflight only reads omitted paths and skips root-level constraints when discounts are present',
        'Compass forgot to merge the previous response’s request_constraints with the newly returned set',
        'Passing ucp.request_constraints disables server schema validation for the following checkout call',
        'Request constraints are advisory hints; only the Business’s runtime evaluation is authoritative',
      ],
      answer: 3,
      why: '<code>ucp.request_constraints</code> is an optional preflight optimization that narrows the next request shape locally. Hearth &amp; Roam remains authoritative for both schema validation and live runtime rules like promo expiration or inventory, and each response replaces any earlier constraint set.',
    },
    {
      q: 'Hearth & Roam returns <code>actions["com.hearthandroam.verify"][0]</code> with <code>id: "ver-1"</code> and a verification URL inside <code>config</code>. Maya completes the verification pop-up in Compass. When may Compass treat verification as finished?',
      options: [
        'Only after a subsequent authoritative response from Hearth & Roam omits that Action instance',
        'Immediately after the pop-up closes, because Actions self-report success once external UI exits',
        'As soon as Compass executes any custom script URL included under unrecognized fields in config',
        'Never over GET Checkout, because Actions only appear on Checkout Complete error responses',
      ],
      answer: 0,
      why: 'A Platform must never assume an Action’s gated effect succeeded just because an external surface finished, and must ignore unrecognized fields in <code>config</code>. Hearth & Roam’s subsequent authoritative response decides the outcome and omits <code>actions</code> once no Actions remain.',
    },
    {
      q: 'Hearth & Roam sends two <code>dev.ucp.shopping.policy.return</code> entries: a response-wide 30-day default (omitting <code>applies_to</code>) and a final-sale rule with <code>applies_to: ["$.line_items[0]"]</code>, plus a <code>com.hearthandroam.policy.terms</code> rule on root. How do they resolve on line item 0?',
      options: [
        'Both return policies merge their text together, and the custom terms rule is dropped as unknown',
        'Both return policies tie at depth 0, forcing Compass to fall back to links[] for line item 0',
        'Only the final-sale return policy governs return terms, and the independent terms policy still applies',
        'The response-wide return policy overrides line item 0 because root defaults evaluate after overrides',
      ],
      answer: 2,
      why: 'Policies of different <code>type</code> apply independently, so the custom terms policy still applies via its <code>description</code>. Same-type policies never merge: longest-prefix match picks <code>$.line_items[0]</code> at score <code>(2, 1)</code> over root <code>(0, 1)</code>, replacing the 30-day default on line 0.',
    },
  ],
  steps: [
    {
      short: 'Checkout',
      chapter: 'setup',
      title: 'One checkout carries four shared needs',
      body: [
        'Maya asks Compass to order 250 g of whole-bean coffee from Hearth & Roam. Her checkout includes promo code <code>ROAST10</code>, a buyer verification hook, plus shipping and return rules.',
        'These needs recur across Cart, Checkout, and Catalog: exact weights, server-locked fields, out-of-band verification steps, and machine-readable store terms.',
        'UCP <code>v2026-08-25</code> standardizes four cross-cutting primitives so every Business and Platform shares one contract.',
      ],
      callout: {
        kind: 'insight',
        text: 'Shared primitives keep units, input rules, extension work, and store terms uniform across Cart, Checkout, and Catalog.',
      },
      metrics: { retries: 0, centErr: 0, actions: 1, policyOk: 'links only' },
      scene: scene(
        {
          compass: compass({ sub: 'Maya · Platform' }),
          checkout: box(400, 175, 'Checkout Session', {
            icon: 'service',
            tone: 'teal',
            sub: '4 shared primitives',
            tags: [tag('v2026-08-25', 'teal')],
          }),
          hearth: hearth({ sub: 'MoR · Business' }),
          setupPanel: panel(400, 380, 'Maya’s Hearth & Roam checkout', [
            '  item:   250g whole-bean coffee',
            '  promo:  ROAST10 (B2B locked)',
            '  verify: B2B eligibility hook',
            '  terms:  links[] only so far',
          ]),
        },
        {
          req: link('compass', 'checkout', { label: 'build cart', tone: 'blue' }),
          srv: link('checkout', 'hearth', { label: 'MoR state', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['req', 'srv'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.8 }],
      ),
    },
    {
      short: 'Float drift',
      chapter: 'problem',
      title: 'Floating-point weights cause rounding drift',
      body: [
        'First, Compass tries sending coffee weight as a JSON decimal: <code>quantity: 0.25</code> kg priced at <code>$19.99</code> per kilogram.',
        'Binary floating point yields <code>0.25 × 19.99 = 4.9975</code> dollars, or <code>499.75</code> cents. Compass rounds half-up to <code>500</code> cents, while Hearth & Roam truncates to <code>499</code> cents.',
        'Even a 1-cent mismatch breaks line totals, fulfillment reconciliation, and signed AP2 mandates across JavaScript, Python, and SQL stacks.',
      ],
      callout: {
        kind: 'warn',
        text: 'UCP keeps floating-point numbers off the wire and defines zero epsilon tolerances anywhere in quantity or money math.',
      },
      changes: [
        '+ IEEE-754 Float Math box & float drift panel',
        '− Checkout Session & setup panel',
        '~ Rounding drift 0 → 1¢',
      ],
      metrics: { retries: 0, centErr: { v: 1, tone: 'bad' }, actions: 1, policyOk: 'links only' },
      scene: scene(
        {
          compass: compass({ sub: 'rounds to 500¢' }),
          floatErr: box(400, 175, 'IEEE-754 Float Math', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: '0.25 × $19.99 = $4.9975',
            tags: [tag('1¢ mismatch', 'red')],
          }),
          hearth: hearth({ sub: 'truncates 499¢', state: 'down', tone: 'red' }),
          driftPanel: panel(400, 380, 'Why float quantities drift', [
            '! payload: quantity=0.25, $19.99',
            '! Compass rounds half-up:  500c',
            '! Hearth & Roam truncates: 499c',
            '! breaks totals & mandate hash',
          ]),
        },
        {
          reqFloat: link('compass', 'floatErr', { label: '0.25 kg', tone: 'blue' }),
          badTotal: link('floatErr', 'hearth', { label: '500c != 499c', style: 'fail' }),
        },
        [
          { path: ['reqFloat'], kind: 'ucp', rate: 0.8 },
          { path: ['badTotal'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Sale basis',
      chapter: 'solution',
      title: 'Minor-unit integers and sale basis units keep totals exact',
      body: [
        'UCP bans floats on the wire, using minor-unit integer cents for money and integer step counts for quantities. A <span class="term">sale basis</span> defines each step as <code>10^-scale</code> of a <code>unit</code> plus an advisory ordering <code>increment</code>.',
        'Hearth & Roam prices beans at <code>7200</code> cents/kg with <code>unit: "KGM"</code>, <code>scale: 3</code> (1 g steps), and <code>increment: 50</code>. Ordering <code>quantity: 250</code> gives <code>7200 × 250 × 10^-3 = 1800</code> cents exact.',
        'Counted items default to <code>each</code> (<code>C62</code>, <code>scale: 0</code>), omitting <code>quantity_unit</code>. JSON wire integers cap at <code>±(2^53 − 1)</code>, bounding maximum <code>scale</code> to <code>15</code>.',
      ],
      callout: {
        kind: 'tip',
        text: 'Machine identity uses (<code>unit</code>, effective <code>scale</code>) only. <code>display_text</code> and <code>increment</code> are excluded from mismatch comparison, and Rec21 X-package codes are banned.',
      },
      changes: [
        '+ Sale-Basis Units box & quantity_unit panel',
        '− IEEE-754 Float Math & float drift panel',
        '~ Rounding drift 1 → 0¢',
      ],
      metrics: { retries: 0, centErr: { v: 0, tone: 'good' }, actions: 1, policyOk: 'links only' },
      scene: scene(
        {
          compass: compass({ sub: 'quantity: 250' }),
          unitBox: box(400, 175, 'Sale-Basis Units', {
            icon: 'table',
            tone: 'teal',
            sub: 'integer steps · scale 3',
            tags: [tag('1800¢ exact', 'green')],
          }),
          hearth: hearth({ sub: '7200¢/kg · 0¢ drift' }),
          unitPanel: panel(400, 385, 'quantity_unit (sale basis)', [
            '+ unit: "KGM" · scale: 3 (1 g)',
            '+ display_text: "kg" (UI only)',
            '+ increment: 50 · quantity: 250',
            '+ 7200c/kg -> 1800c exact',
            '# C62/0 = each · max scale 15',
          ]),
        },
        {
          reqUnit: link('compass', 'unitBox', { label: '250 steps', tone: 'blue' }),
          okUnit: link('unitBox', 'hearth', { label: '1800c exact', tone: 'teal', heads: 'both' }),
        },
        [{ path: ['reqUnit', 'okUnit'], kind: 'ucp', bounce: true, back: 'ucp', rate: 0.9 }],
      ),
    },
    {
      short: 'Blind PUTs',
      chapter: 'problem',
      title: 'Blind updates on locked fields waste round trips',
      body: [
        'Next, Hearth & Roam locks Maya’s B2B promo code <code>ROAST10</code> on the checkout session. Compass tries replacing it or clearing <code>discounts.codes</code>.',
        'Because the base schema still permits <code>discounts.codes</code>, Compass cannot tell locally that it is frozen. Three update calls fail server validation.',
        'Without response-carried rules, Platforms waste round trips discovering per-session locks and conditional fields.',
      ],
      callout: {
        kind: 'warn',
        text: 'Static capability schemas describe general field shapes, not runtime locks or per-session requirements.',
      },
      changes: [
        '+ Server Rule Rejection box & blind retries panel',
        '− Sale-Basis Units & quantity_unit panel',
        '~ Wasted retries 0 → 3',
      ],
      metrics: { retries: { v: 3, tone: 'bad' }, centErr: 0, actions: 1, policyOk: 'links only' },
      scene: scene(
        {
          compass: compass({ sub: '3 blind PUTs', tags: [tag('3 blind rejects', 'red')] }),
          rejectBox: box(400, 175, 'Server Rule Rejection', {
            icon: 'lock',
            tone: 'red',
            state: 'hot',
            sub: 'ROAST10 locked · 3x fail',
          }),
          hearth: hearth({ sub: 'locks ROAST10' }),
          retryPanel: panel(400, 380, 'Blind update retries (3 wasted)', [
            '! PUT discounts: ["SAVE20"] -> 400',
            '! PUT discounts: []       -> 400',
            '! PUT card w/o billing    -> 400',
            '# static schema allowed all 3',
          ]),
        },
        {
          tryPut: link('compass', 'rejectBox', { label: '3 blind PUTs', tone: 'blue' }),
          rejectPut: link('rejectBox', 'hearth', { label: 'locked ROAST10', style: 'fail' }),
        },
        [
          { path: ['tryPut'], kind: 'ucp', rate: 1.4 },
          { path: ['rejectPut'], kind: 'fail', rate: 1.4 },
        ],
      ),
    },
    {
      short: 'Constraints',
      chapter: 'solution',
      title: 'Response-carried request_constraints stops wasted retries',
      body: [
        'Hearth & Roam embeds <span class="term">request_constraints</span> inside <code>ucp</code>, carrying response-level JSON Schema and JSONPath input rules for the next request. Each rule pairs a target <code>path</code> with <code>required</code>, <code>properties</code>, or <code>anyOf</code> (plus nested <code>enum</code> or <code>const</code>).',
        'Omitting <code>path</code> defaults to that object’s Normalized Path (<code>$</code> at root), locking <code>discounts.codes</code> to <code>["ROAST10"]</code>.',
        'An instrument-scoped rule can also use <code>anyOf</code> branches to require <code>cvc</code> for PAN cards or <code>cryptogram</code> and <code>eci_value</code> for network tokens. Compass preflights locally, dropping wasted retries to 0.',
      ],
      callout: {
        kind: 'tip',
        text: 'Each authoritative response replaces the previous constraint set; omitting <code>request_constraints</code> clears it. Server validation remains authoritative.',
      },
      changes: [
        '+ request_constraints spec, Preflight Evaluator & constraints panel',
        '− Server Rule Rejection & blind retries panel',
        '~ Wasted retries 3 → 0',
      ],
      metrics: { retries: { v: 0, tone: 'good' }, centErr: 0, actions: 1, policyOk: 'links only' },
      scene: scene(
        {
          compass: compass({ y: 210, sub: 'local preflight', tags: [tag('0 wasted retries', 'green')] }),
          rcSpec: box(400, 82, 'request_constraints', {
            icon: 'file',
            tone: 'teal',
            sub: 'ucp member · response-carried',
          }),
          preflight: box(400, 210, 'Preflight Evaluator', {
            icon: 'filter',
            tone: 'teal',
            sub: 'JSONPath + anyOf',
          }),
          hearth: hearth({ y: 210, sub: 'enforces rules' }),
          rcPanel: panel(400, 385, 'ucp.request_constraints', [
            '+ root path "$" (omitted default)',
            '+ discounts.codes const ["ROAST10"]',
            '+ credential anyOf: [pan|token]',
            '# replaced every authoritative resp',
          ]),
        },
        {
          emitRc: link('hearth', 'rcSpec', { label: 'authoritative resp', fromSide: 't', toSide: 'r', tone: 'orange', labelAt: 0.65 }),
          feedPref: link('rcSpec', 'preflight', { label: 'rules', fromSide: 'b', toSide: 't', style: 'dashed', tone: 'teal' }),
          reqOk: link('compass', 'preflight', { label: 'preflight', tone: 'blue' }),
          sendOk: link('preflight', 'hearth', { label: 'valid PUT', tone: 'teal' }),
        },
        [
          { path: ['emitRc', 'feedPref'], kind: 'profile', rate: 0.7 },
          { path: ['reqOk', 'sendOk'], kind: 'ucp', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Flag sprawl',
      chapter: 'problem',
      title: 'Ad-hoc extension flags collide on checkout status',
      body: [
        'Next, Hearth & Roam needs Maya’s B2B verification before completing checkout. Meanwhile, a second extension adds an age compliance gate.',
        'If every extension invents private boolean flags or custom checkout <code>status</code> strings, Platforms break on unknown states and extensions race over one status field.',
        'Core capabilities need one horizontal queue for out-of-band work instead of bespoke flags per extension.',
      ],
      callout: {
        kind: 'warn',
        text: 'Checkout defines 6 fixed status values. Extensions cannot invent custom status values or demand per-extension polling loops.',
      },
      changes: [
        '+ Ad-hoc Status Flags box & bespoke flags panel',
        '− request_constraints, Preflight Evaluator & constraints panel',
        '~ Pending actions 1 → 2',
      ],
      metrics: { retries: 0, centErr: 0, actions: { v: 2, tone: 'bad' }, policyOk: 'links only' },
      scene: scene(
        {
          compass: compass({ y: 185, sub: 'unknown flags' }),
          flagBox: box(400, 185, 'Ad-hoc Status Flags', {
            icon: 'alert',
            tone: 'red',
            state: 'hot',
            sub: '2 gates fight status',
            tags: [tag('status collision', 'red')],
          }),
          hearth: hearth({ y: 185, sub: 'ad-hoc booleans' }),
          flagPanel: panel(400, 380, 'Why bespoke extension flags fail', [
            '! custom status: "b2b_pending"?!',
            '! b2b_verified=false vs age_wait',
            '! Platform lacks custom poll logic',
            '# 6 core statuses cannot absorb N',
          ]),
        },
        {
          badFlags: link('hearth', 'flagBox', { label: 'ad-hoc flags', tone: 'orange' }),
          breakPlat: link('flagBox', 'compass', { label: 'unknown states', style: 'fail' }),
        },
        [
          { path: ['badFlags'], kind: 'ucp', rate: 0.9 },
          { path: ['breakPlat'], kind: 'fail', rate: 1.0 },
        ],
      ),
    },
    {
      short: 'actions{}',
      chapter: 'technique',
      title: 'Horizontal actions isolate extension work with trust boundaries',
      body: [
        'UCP solves flag sprawl with an <span class="term">Action</span>, an outstanding unit of extension-defined work gating an effect. Businesses emit entries in a response-only <code>actions</code> map, keyed by reverse-domain Action type.',
        'Each instance carries an immutable <code>id</code> and optional <code>config</code>. A diagnostic <code>messages[]</code> item links to it via JSONPath, keeping the same <code>id</code> until resolved.',
        'Trust boundaries protect Platforms: Compass reads only declared <code>config</code> keys and never executes arbitrary code. Hearth &amp; Roam’s next response remains authoritative.',
      ],
      callout: {
        kind: 'tip',
        text: 'Cart, Checkout, and Catalog adopt <code>actions</code>. When no Actions remain outstanding on a fresh response, the Business must omit <code>actions</code>.',
      },
      changes: [
        '+ actions{} Map, Trust Boundary & actions panel',
        '− Ad-hoc Status Flags & bespoke flags panel',
        '~ Pending actions 2 → 1',
      ],
      metrics: { retries: 0, centErr: 0, actions: { v: 1, tone: 'warn' }, policyOk: 'links only' },
      scene: scene(
        {
          compass: compass({ y: 205, sub: 'safe delegate' }),
          trustGuard: box(400, 82, 'Trust Boundary', {
            icon: 'shield',
            tone: 'amber',
            sub: 'allowlist config · no raw HTML',
          }),
          actionQueue: box(400, 205, 'actions{} Map', {
            icon: 'layers',
            tone: 'teal',
            sub: 'com.hearthandroam.verify',
            tags: [tag('response-only', 'teal')],
          }),
          hearth: hearth({ y: 205, sub: 'gates completion' }),
          actPanel: panel(400, 385, 'Response-only actions & message', [
            '+ actions["...verify"][0]:',
            '  id: "ver-1" · config: {url}',
            '+ msg path: $.actions[...][0]',
            '# omitted when 0 remain',
          ]),
        },
        {
          emitAct: link('hearth', 'actionQueue', { label: 'actions{} + msg', tone: 'orange' }),
          checkTrust: link('actionQueue', 'trustGuard', { label: 'trust check', fromSide: 't', toSide: 'b', tone: 'amber' }),
          execAct: link('trustGuard', 'compass', { label: 'safe config', fromSide: 'l', toSide: 't', tone: 'blue' }),
          pollAuth: link('compass', 'actionQueue', { label: 're-fetch state', fromSide: 'r', toSide: 'l', style: 'dashed', tone: 'teal' }),
        },
        [
          { path: ['emitAct', 'checkTrust', 'execAct'], kind: 'ucp', rate: 0.7 },
          { path: ['pollAuth'], kind: 'sig', bounce: true, back: 'ucp', rate: 0.7 },
        ],
      ),
    },
    {
      short: 'Policies',
      chapter: 'technique',
      title: 'Declarative policies structure business rules beside links',
      body: [
        'Verification clears, so Hearth & Roam omits <code>actions</code>. Now Compass needs structured return and shipping terms instead of raw HTML pages.',
        'UCP provides a top-level <code>policies[]</code> array. Each <span class="term">policy</span> is a machine-readable business rule with a reverse-domain <code>type</code> and required <code>description</code>.',
        'Well-known policy type <code>dev.ucp.shopping.policy.return</code> pairs with custom types like <code>com.hearthandroam.policy.terms</code>. Platforms render unknown types via <code>description</code> and fall back to <code>links[]</code> when <code>policies[]</code> is absent.',
      ],
      callout: {
        kind: 'insight',
        text: 'links[] stays the always-present human fallback; policies[] adds typed, machine-readable rules on top.',
      },
      changes: [
        '+ policies[] Rules box & policies vs links panel',
        '− actions{} Map, Trust Boundary & actions panel',
        '~ Pending actions 1 → 0',
        '~ Policy clear links only → 2 typed rules',
      ],
      metrics: { retries: 0, centErr: 0, actions: { v: 0, tone: 'good' }, policyOk: '2 typed rules' },
      scene: scene(
        {
          compass: compass({ y: 185, sub: 'type + description' }),
          policyBox: box(400, 185, 'policies[] Rules', {
            icon: 'registry',
            tone: 'teal',
            sub: 'open reverse-DNS',
            tags: [tag('links[] fallback', 'teal')],
          }),
          hearth: hearth({ y: 185, sub: '0 actions · emits' }),
          polPanel: panel(400, 380, 'policies[] vs links[] fallback', [
            '+ dev.ucp.shopping.policy.return',
            '+ com.hearthandroam.policy.terms',
            '+ description: required summary',
            '# empty/absent -> use links[]',
          ]),
        },
        {
          emitPol: link('hearth', 'policyBox', { label: 'policies + links', tone: 'orange' }),
          readPol: link('policyBox', 'compass', { label: 'typed terms', tone: 'teal' }),
        },
        [{ path: ['emitPol', 'readPol'], kind: 'profile', rate: 0.8 }],
      ),
    },
    {
      short: 'Overrides',
      chapter: 'technique',
      title: 'Policy targeting resolves same-type overrides without merging',
      body: [
        'Hearth & Roam emits two return policies: a response-wide 30-day default and a final-sale rule with <code>applies_to: ["$.line_items[0]"]</code>.',
        'Same-type rules never merge. Longest-prefix matching picks the top <code>(depth, precision)</code> score: path depth first, then singular query (<code>1</code>) over set match (<code>0</code>).',
        'On line 0, <code>(2, 1)</code> replaces root <code>(0, 1)</code>. A paired <code>messages[]</code> warning with <code>presentation: "disclosure"</code> forces unhideable display.',
      ],
      callout: {
        kind: 'warn',
        text: 'Two same-type policies tying at equal (depth, precision) are an authoring error. Never merge policy bodies client-side.',
      },
      changes: [
        '+ Precedence Resolver box & targeting panel',
        '− policies[] Rules & policies vs links panel',
        '~ Policy clear 2 typed rules → resolved',
      ],
      metrics: { retries: 0, centErr: 0, actions: 0, policyOk: { v: 'resolved', tone: 'good' } },
      scene: scene(
        {
          compass: compass({ y: 185, sub: 'shows disclosure', tags: [tag('final-sale pinned', 'amber')] }),
          resolver: box(400, 185, 'Precedence Resolver', {
            icon: 'merge',
            tone: 'teal',
            sub: '(depth, precision)',
            tags: [tag('no body merging', 'teal')],
          }),
          hearth: hearth({ y: 185, sub: '2 return + 1 terms' }),
          precPanel: panel(400, 385, 'Targeting & (depth, precision)', [
            '  root default    -> (0, 1)',
            '+ $.line_items[0] -> (2, 1) wins',
            '+ same type replaces (no merge)',
            '+ disclosure msg pairs via code',
            '# different types apply together',
          ]),
        },
        {
          polIn: link('hearth', 'resolver', { label: 'applies_to', tone: 'orange' }),
          polOut: link('resolver', 'compass', { label: '(2,1) disclosure', tone: 'teal' }),
        },
        [
          { path: ['polIn'], kind: 'profile', rate: 0.7 },
          { path: ['polOut'], kind: 'sig', rate: 0.8 },
        ],
      ),
    },
    {
      short: 'Trade-offs',
      chapter: 'tradeoff',
      title: 'Client evaluators add complexity while Business rules stay authoritative',
      body: [
        'Evaluating JSONPath constraints, sandboxing Actions, and resolving policy precedence add real client engineering work inside Compass.',
        'Even when local preflight passes, <code>ucp.request_constraints</code> stays strictly advisory. If promo stock expires between turns, Hearth &amp; Roam still rejects the update server-side.',
        'Platforms skip malformed or resource-heavy constraints during preflight rather than failing, letting the Business enforce every authoritative rule.',
      ],
      callout: {
        kind: 'insight',
        text: 'Never drop server validation because a client ran preflight. Request constraints trim round trips; only Business responses are authoritative.',
      },
      changes: [
        '+ Platform Evaluators zone, Preflight & Policy, Action Sandbox & trade-off panel',
        '− Precedence Resolver & targeting panel',
        '~ Wasted retries 0 → 1',
      ],
      metrics: { retries: { v: 1, tone: 'warn' }, centErr: 0, actions: 0, policyOk: { v: 'resolved', tone: 'good' } },
      scene: scene(
        {
          compass: compass({ y: 185, sub: 'client logic' }),
          platZone: zone(390, 165, 276, 220, 'Platform Evaluators', { tone: 'blue', sub: 'Compass' }),
          evalBox: box(390, 130, 'Preflight & Policy', {
            icon: 'filter',
            tone: 'teal',
            sub: 'advisory JSONPath',
          }),
          sandbox: box(390, 226, 'Action Sandbox', {
            icon: 'shield',
            tone: 'amber',
            sub: 'strict config trust',
          }),
          hearth: hearth({
            y: 185,
            sub: 'final validation',
            tags: [tag('promo expired', 'red')],
          }),
          tradePanel: panel(400, 390, 'Platform cost vs server authority', [
            '! client adds JSONPath + policy code',
            '! preflight is advisory only (1 err)',
            '+ skips malformed hints safely',
            '+ Business checks remain final',
          ]),
        },
        {
          toEval: link('compass', 'evalBox', { label: 'preflight', fromSide: 'r', toSide: 'l', fromShift: -8, mid: 0.35, labelAt: 0.74, tone: 'blue' }),
          toSand: link('compass', 'sandbox', { label: 'trust guard', fromSide: 'r', toSide: 'l', fromShift: 8, mid: 0.35, labelAt: 0.74, style: 'dashed', tone: 'amber' }),
          staleErr: link('evalBox', 'hearth', { label: 'stale -> 400', fromSide: 'r', toSide: 'l', mid: 0.55, labelAt: 0.28, style: 'fail' }),
        },
        [
          { path: ['toEval'], kind: 'ucp', rate: 0.8 },
          { path: ['staleErr'], kind: 'fail', rate: 0.9 },
        ],
      ),
    },
    {
      short: 'Recap',
      chapter: 'recap',
      title: 'Recap: four primitives shared across UCP',
      body: [
        '<ul class="takeaways">'
          + '<li><b>Minor-unit cents &amp; sale basis:</b> Money uses minor-unit cents and quantities count integer <code>10^-scale</code> steps (<code>C62</code>/<code>0</code> for <code>each</code>; max <code>scale</code> 15).</li>'
          + '<li><b>Request Constraints:</b> Responses emit <code>ucp.request_constraints</code> with JSONPath and <code>anyOf</code> rules so Platforms preflight locally.</li>'
          + '<li><b>Horizontal actions{}:</b> Extensions put gated work (<code>id</code>, <code>config</code>) in response-only <code>actions</code> under Platform trust boundaries.</li>'
          + '<li><b>Declarative policies[]:</b> Typed <code>policies[]</code> resolve overrides by <code>(depth, precision)</code> without merging and pair with <code>disclosure</code> warnings.</li>'
          + '<li><b>Advisory vs authoritative:</b> Client evaluators add complexity, and constraints stay advisory hints never replacing server checks.</li>'
          + '</ul>',
      ],
      callout: {
        kind: 'next',
        text: 'Next up: <b>REST Binding: Semantics, Headers &amp; Idempotency</b>. How UCP carries negotiated commerce state over HTTP/JSON with UCP-Agent and Idempotency-Key.',
      },
      changes: [
        '+ Four UCP Primitives hub & checklist panel',
        '− Platform Evaluators zone, Preflight & Policy, Action Sandbox & trade-off panel',
        '~ Wasted retries 1 → 0',
        '~ Policy clear resolved → clear',
      ],
      metrics: { retries: { v: 0, tone: 'good' }, centErr: { v: 0, tone: 'good' }, actions: { v: 0, tone: 'good' }, policyOk: { v: 'clear', tone: 'good' } },
      scene: scene(
        {
          compass: compass({ y: 175, tags: [tag('preflight + sandbox', 'blue')] }),
          primitives: box(400, 175, 'Four UCP Primitives', {
            icon: 'layers',
            tone: 'teal',
            sub: '4 shared primitives',
            tags: [tag('v2026-08-25', 'green')],
          }),
          hearth: hearth({ y: 175, tags: [tag('authoritative MoR', 'orange')] }),
          recapPanel: panel(400, 380, 'v2026-08-25 primitives checklist', [
            '+ units:    integer steps + cents',
            '+ request_constraints: preflight',
            '+ actions:  trust-bounded map',
            '+ policies: (depth,prec) + links',
            '# Business evaluation stays final',
          ]),
        },
        {
          toCore: link('compass', 'primitives', { label: 'units + rules', tone: 'blue' }),
          fromCore: link('primitives', 'hearth', { label: 'authoritative', tone: 'orange', heads: 'both' }),
        },
        [{ path: ['toCore', 'fromCore'], kind: 'ucp', bounce: true, back: 'profile', rate: 0.9 }],
      ),
    },
  ],
};
