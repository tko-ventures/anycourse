// Universal Commerce Protocol Playbook: failure diagnostics by scenario,
// capability & extension matrix (v2026-08-25 vs draft@6ebfda2), transport &
// payment handler pickers, and verified UCP ground-truth defaults.
// `npm run facts -- ucp` checks every name and lesson link (`factNames` below).

const FACTS = 'content/ucp/facts/ucp-v2026-08-25.json';

// A row is [groundTruthKeyOrNull, valueOrTitle, why, expectedScope?].
export const useCases = [
  {
    id: 'discovery-negotiation',
    tone: 'blue',
    title: 'Discovery Fails or Negotiated Extensions Vanish',
    when: 'A Platform request triggers 4xx/424 discovery errors, or an extension like fulfillment or discount disappears from responses.',
    goal: 'Validate namespace provenance, advertise exact YYYY-MM-DD versions, and preserve extension parent chains.',
    rules: [
      ['UCP-Agent', 'Advertise Platform profile URI on every call', 'Pass UCP-Agent: profile="https://..." (REST) or meta["ucp-agent"] (MCP) so the Business can fetch your profile.', 'http-header'],
      ['supported_versions', 'Link older protocol leaf profiles cleanly', 'Exact date match applies on ucp.version; older releases sit under supported_versions in the Business profile.', 'protocol-field'],
      ['map_order', 'Preserve preferred registry traversal order', 'Annotate ucp.map_order when sibling capabilities or handlers have deterministic display/priority order.', 'protocol-field'],
    ],
    mechanisms: [
      ['capabilities_incompatible', 'Empty intersection returns HTTP 200 error body', 'Check version dates and overlapping root capabilities when status is error with empty capabilities.', 'protocol-error'],
      ['version_unsupported', 'Unsupported ucp.version fails with HTTP 422', 'Read the Business supported_versions map before requesting an older release snapshot.', 'protocol-error'],
      ['profile_unreachable', 'Profile fetch failure returns HTTP 424', 'Ensure HTTPS, valid DNS resolution to public IPs, and HTTP cache headers on both profiles.', 'protocol-error'],
    ],
    practice: [
      ['dev.ucp.shopping.checkout', 'Parent root required for checkout extensions', 'If checkout drops from intersection, extensions specifying extends: dev.ucp.shopping.checkout are pruned as orphans.', 'ucp-capability'],
      ['dev.ucp.shopping.fulfillment', 'Matches parent capabilities automatically', 'Declare exact YYYY-MM-DD version matching ucp.version for every dev.ucp.* entry.', 'ucp-extension'],
      [null, 'Enforce label-aligned Authority Binding', 'Validate schema URL host reversed labels equal or prefix the entity name; reject IP hosts and user@ credentials.', null],
    ],
    watch: 'Never serve a third-party or custom schema from a generic CDN host (cdn.example.com for com.example.pay); Authority Binding checks the schema URL host directly and rejects non-aligned domains.',
    lessons: ['why-ucp', 'namespaces-authority', 'profiles-discovery', 'capability-negotiation', 'schema-composition', 'versioning-snapshots'],
  },
  {
    id: 'checkout-escalation',
    tone: 'orange',
    title: 'Checkout Stalls, Double-Charges, or Loops on Retries',
    when: 'Agents misread error severities, retry non-idempotent mutations, or trap users in incomplete checkout loops.',
    goal: 'Drive the 6-state checkout machine cleanly using severities, request_constraints, Idempotency-Key, and continue_url.',
    rules: [
      ['incomplete', 'Fix missing fields programmatically first', 'Resolve recoverable errors via PUT /checkout-sessions/{id} before escalating to the buyer.', 'checkout-status'],
      ['requires_escalation', 'Hand off when buyer input/review is required', 'Surface continue_url or Embedded Protocol UI whenever errors carry requires_buyer_input or requires_buyer_review.', 'checkout-status'],
      ['ready_for_complete', 'Only call /complete once status reaches ready', 'Wait until all errors clear and status transitions to ready_for_complete before submitting payment.', 'checkout-status'],
    ],
    mechanisms: [
      ['recoverable', 'Platform updates session and retries API call', 'Used for invalid shipping option, missing subtotal fields, or stale cart constraints.', 'error-severity'],
      ['requires_buyer_input', 'Escalate to buyer via continue_url or EP', 'Used when merchant-specific fields, age verification, or bespoke options require direct human entry.', 'error-severity'],
      ['unrecoverable', 'Abort session and create a fresh checkout', 'Returned on expired carts, permanently sold-out stock, or empty capability intersection.', 'error-severity'],
    ],
    practice: [
      ['Idempotency-Key', 'UUID required on mutating POST/PUT routes', 'Prevents duplicate checkouts or charges during network retries; mismatched payload returns HTTP 409.', 'http-header'],
      ['request_constraints', 'Respect merchant-locked fields (JSONPath)', 'Honor response constraints (e.g. locked negotiated discounts or billing address hints) to avoid wasted retries.', 'protocol-field'],
      ['continue_url', 'Always preserve graceful web fallback', 'Present continue_url to the user on requires_escalation, capabilities_incompatible, or unsupported flows.', 'protocol-field'],
    ],
    watch: 'Never invent client-side floating-point totals: UCP amounts use minor-unit integers (cents) and quantities use integer steps with scale (e.g. UN/CEFACT KGM at scale 3).',
    lessons: ['constraints-actions-policies', 'rest-transport', 'embedded-protocol', 'permalink-handoff', 'checkout-state-machine', 'fulfillment-extension'],
  },
  {
    id: 'payments-compliance',
    tone: 'violet',
    title: 'PCI Scope Leaks, Payment Declines, or Unverified Agents',
    when: 'Platforms touch raw PANs, 3DS2 breaks headless agent flows, or autonomous checkouts lack cryptographic user intent.',
    goal: 'Keep credentials one-way Platform → Business, handle 3DS2 via Actions, and lock autonomous spends with AP2 mandates.',
    rules: [
      ['payment_handlers', 'Negotiate handlers dynamically per checkout', 'Businesses advertise eligible handlers (com.google.pay, dev.shopify.shop_pay, or custom tokenizers) per cart state.', 'protocol-field'],
      ['available_instruments', 'Match instrument types before acquisition', 'Inspect handler instrument types and constraints before calling the Credential Provider to tokenize.', 'protocol-field'],
      ['ucp_request', 'Keep credentials write-only on requests', 'Credentials flow Platform → Business only; Businesses must never echo payment credentials in responses.', 'schema-annotation'],
    ],
    mechanisms: [
      ['dev.ucp.common.payment.authentication', 'Run Device Data Collection & 3DS2 via Actions', 'Surfaces invisible fingerprinting or interactive 3DS challenge iframes inside response actions{}.', 'ucp-extension'],
      ['dev.ucp.common.payment.ap2_mandate', 'Bind autonomous payments with VDC mandates', 'Cryptographically signs checkout commitments and user mandates with JCS canonicalization.', 'ucp-extension'],
      ['dev.ucp.common.payment.split_payments', 'Combine gift cards, loyalty, and cards safely', 'Orders multiple payment instruments cleanly and prevents partial capture without rollback rules.', 'ucp-extension'],
    ],
    practice: [
      ['action.ready', 'Complete EP handshake for payment actions', 'Render challenge URLs via Embedded Protocol host listening for action.ready, action.done, and action.error.', 'embedded-rpc'],
      ['dev.ucp.common.payment.terms', 'Model deposits & deferred payment schedules', 'Advertise due-now vs scheduled post-purchase installments cleanly in checkout and order responses.', 'ucp-extension'],
      ['ec.ready', 'Use EP checkout handshake for custom flows', 'Listen for ec.ready before sending ec.start or syncing ec.payment.credential_request.', 'embedded-rpc'],
    ],
    watch: 'Never cache or log raw card numbers on the Platform or Business outside the Credential Provider / PSP boundary: route acquisition through /tokenize or a platform/processor tokenizer handler.',
    lessons: ['payment-trust-handlers', 'tokenization-archetypes', 'payment-auth-3ds', 'ap2-splits-terms'],
  },
  {
    id: 'security-signatures',
    tone: 'amber',
    title: 'Spoofed Webhooks, Key Rotation Outages, or SSRF Risks',
    when: 'A Business receives forged platform headers, order webhooks fail verification after key rotation, or profile fetchers probe internal IPs.',
    goal: 'Authenticate permissionlessly via RFC 9421 + JWK discovery, rotate keys via dual kid entries, and harden profile fetchers.',
    rules: [
      ['Signature-Input', 'Describe signed HTTP components explicitly', 'Cover @method, @path, content-digest, and keyid matching a JWK published in /.well-known/ucp keys[].', 'http-header'],
      ['Content-Digest', 'Hash raw request/webhook body bytes (RFC 9530)', 'Bind payload bytes to the signature so any middlebox or attacker mutation fails verification immediately.', 'http-header'],
      ['Signature-Agent', 'Optional WBA interop key-directory hint', 'Verify ES256 baseline universally; add EdDSA (Ed25519) for Web Bot Auth interoperability.', 'http-header'],
    ],
    mechanisms: [
      ['key_not_found', 'Advertise overlapping keys[] during rotation', 'Keep both old and new public JWKs in /.well-known/ucp until cache max-age expires to avoid 401 outages.', 'protocol-error'],
      ['digest_mismatch', 'Reject tampered payloads before parsing JSON', 'Return HTTP 400 (REST) or -32600 (MCP) whenever raw bytes do not match Content-Digest.', 'protocol-error'],
      ['dev.ucp.common.identity_linking', 'Delegate user login via OAuth 2.0 discovery', 'Use /.well-known/oauth-authorization-server so Platforms never handle user passwords directly.', 'ucp-capability'],
    ],
    practice: [
      ['dev.ucp.shopping.order', 'Sign every outbound order/adjustment webhook', 'Businesses assert identity via UCP-Agent + RFC 9421 headers so Platforms verify order updates safely.', 'ucp-capability'],
      ['dev.ucp.shopping.buyer_consent', 'Carry GDPR/CCPA consent via reverse-DNS keys', 'Propagate granular privacy choices through cart and checkout without leaking unnecessary PII.', 'ucp-extension'],
      [null, 'Block private/metadata IPs after DNS resolution', 'Guard profile and schema fetchers against DNS rebinding to 169.254.169.254, 127.0.0.1, and RFC 1918 ranges.', null],
    ],
    watch: 'Validating hostname syntax alone is not SSRF defense: attackers can point evil.example DNS A records at 169.254.169.254. Always validate resolved IP addresses right before connecting.',
    lessons: ['order-webhooks', 'identity-linking', 'signatures-key-rotation', 'privacy-signals-ssrf', 'design-merchant-adapter', 'design-agentic-platform'],
  },
];

export const MATRICES = {
  capabilities: [
    ['dev.ucp.shopping.checkout', 'Core (v2026-08-25)', 'Session lifecycle, totals, errors, continue_url, payment execution.'],
    ['dev.ucp.shopping.cart', 'Core (v2026-08-25)', 'Pre-checkout item collection without payment handlers or tax finality.'],
    ['dev.ucp.shopping.order', 'Core (v2026-08-25)', 'Immutable order snapshot, fulfillment expectations/events, adjustments, webhooks.'],
    ['dev.ucp.shopping.catalog.search', 'Core (v2026-08-25)', 'Filtered catalog discovery with variants, sale-basis units, context & signals.'],
    ['dev.ucp.shopping.catalog.lookup', 'Core (v2026-08-25)', 'Direct lookup by ID / get-product details with authoritative prices.'],
    ['dev.ucp.shopping.permalink', 'Core (v2026-08-25)', 'Stateless URL entry points with compact item tokens & continue_to preference.'],
    ['dev.ucp.shopping.fulfillment', 'Extension (v2026-08-25)', 'Shipping/BOPIS destinations, groups, selectable options, and ETAs.'],
    ['dev.ucp.shopping.discount', 'Extension (v2026-08-25)', 'Promo codes, automatic discounts, and request_constraints locks.'],
    ['dev.ucp.shopping.buyer_consent', 'Extension (v2026-08-25)', 'Privacy consent signals (GDPR/CCPA) on cart and checkout.'],
    ['dev.ucp.common.identity_linking', 'Core (v2026-08-25)', 'OAuth 2.0 user account linking for loyalty and member checkouts.'],
    ['dev.ucp.common.location.search', 'Core (v2026-08-25)', 'Physical store/venue search with deterministic operating hours & amenities.'],
    ['dev.ucp.common.loyalty', 'Extension (v2026-08-25)', 'Member tiers, earn previews, and points redemption across search/cart/checkout.'],
    ['dev.ucp.common.payment.authentication', 'Extension (v2026-08-25)', '3DS2 / SCA Device Data Collection and interactive Challenge actions.'],
    ['dev.ucp.common.payment.ap2_mandate', 'Extension (v2026-08-25)', 'Cryptographic VDC mandates and session locking for autonomous agents.'],
    ['dev.ucp.common.payment.split_payments', 'Extension (v2026-08-25)', 'Ordered multi-instrument checkout (gift card + loyalty + card).'],
    ['dev.ucp.common.payment.terms', 'Extension (v2026-08-25)', 'Deposits, net terms, and deferred post-purchase payment schedules.'],
    ['dev.ucp.common.feed / catalog.feed', 'Draft (main@6ebfda2)', 'Bulk JSONL/Parquet snapshot manifests for large-scale ingestion.'],
    ['dev.ucp.common.ask', 'Draft (main@6ebfda2)', 'Natural-language Q&A scoped to items/locations with structured policy links.'],
    ['dev.ucp.shopping.catalog.recommendations', 'Draft (main@6ebfda2)', 'Anchored cross-sell, upsell, and substitute recommendations inside search.'],
    ['dev.ucp.shopping.purchase_options', 'Draft (main@6ebfda2)', 'Recurring subscriptions and rent/lease options on products, carts, and orders.'],
    ['dev.ucp.shopping.policy.return', 'Draft (main@6ebfda2)', 'Structured return windows and fees carried via core policies[].'],
    ['dev.ucp.food.checkout (+fulfillment, +tip)', 'Draft (main@6ebfda2)', 'Single-venue prepared food orders, dish modifiers, ASAP/scheduled slots, tips.'],
    ['dev.ucp.lodging.booking (+cancellation)', 'Draft (main@6ebfda2)', 'Hotel stays, occupancy, rate plans, payment schedules, cancellation tiers.'],
  ],
  transports: [
    ['REST (HTTP/JSON)', 'OpenAPI 3.x endpoints', 'Standard web APIs, server-to-server bots, idempotent checkout & orders.'],
    ['MCP (OpenRPC)', 'JSON-RPC tools/call + meta', 'AI model tool-calling runtimes keeping identical UCP structuredContent payloads.'],
    ['A2A (Agent2Agent)', 'Agent message binding', 'Direct multi-agent delegation carrying UCP capability envelopes.'],
    ['Embedded Protocol (EP)', 'JSON-RPC 2.0 iframe/WebView', 'Merchant-owned UI for 3DS2 challenges, bespoke options, and visual confirmations.'],
    ['Permalink / continue_url', 'HTTP GET URL / handoff', 'Zero-session entry links or graceful fallback to merchant web checkout.'],
  ],
  handlers: [
    ['Processor Tokenizer', 'Business PSP hosts /tokenize', 'Lowest platform effort; Business PSP issues tokens directly under merchant contract.'],
    ['Platform Tokenizer', 'Platform/Wallet issues token', 'Great for wallet speed (e.g. VaultPay / Shop Pay); requires PSP interoperability.'],
    ['Encrypted Credential', 'CP encrypts payload for Business PSP', 'High security without raw PAN exposure on Platform; Business decrypts via PSP key.'],
  ],
};

// Verified names and defaults from ucp-v2026-08-25.json: [key, scope, description].
export const reference = [
  {
    title: 'Checkout Statuses & Error Severities (v2026-08-25)',
    rows: [
      ['incomplete', 'checkout-status', 'Recoverable data missing; Platform can update via API.'],
      ['requires_escalation', 'checkout-status', 'User action/review needed via continue_url or EP.'],
      ['ready_for_complete', 'checkout-status', 'Validation complete; ready to submit payment.'],
      ['complete_in_progress', 'checkout-status', 'Asynchronous payment/placement in flight.'],
      ['completed', 'checkout-status', 'Order finalized; immutable order confirmation attached.'],
      ['canceled', 'checkout-status', 'Session closed by buyer or Business timeout.'],
      ['recoverable', 'error-severity', 'Programmatically fixable on subsequent update call.'],
      ['requires_buyer_input', 'error-severity', 'Escalate to collect missing user-entered values.'],
      ['requires_buyer_review', 'error-severity', 'Escalate so buyer reviews final terms/risk.'],
      ['unrecoverable', 'error-severity', 'Session cannot proceed; start a fresh checkout.'],
    ],
  },
  {
    title: 'Normative Headers, Tokens & Error Codes',
    rows: [
      ['UCP-Agent', 'http-header', 'Identifies caller profile URI (`profile="https://..."`).'],
      ['Idempotency-Key', 'http-header', 'UUID preventing duplicate mutations on retries (409 on mismatch).'],
      ['Request-Id', 'http-header', 'Correlation UUID traced across caller and Business logs.'],
      ['Signature-Input', 'http-header', 'RFC 9421 signed component list, alg, created, and keyid.'],
      ['Signature', 'http-header', 'RFC 9421 detached cryptographic signature bytes.'],
      ['Content-Digest', 'http-header', 'RFC 9530 SHA-256/512 digest over raw HTTP body bytes.'],
      ['Signature-Agent', 'http-header', 'Optional Web Bot Auth interop key-directory header.'],
      ['continue_url', 'protocol-field', 'Contextual merchant web URL for graceful escalation/fallback.'],
      ['request_constraints', 'protocol-field', 'Response JSONPath constraints guiding valid Platform requests.'],
      ['signature_invalid', 'protocol-error', 'HTTP 401 / MCP -32000 when RFC 9421 verification fails.'],
    ],
  },
];

const LAB = [
  ['Run all 5 UCP local protocol experiments (Authority, Intersection, REST/MCP parity, RFC 9421, Sale-Basis)', 'node content/ucp/lab/run-experiments.mjs'],
  ['Refresh ground-truth schema & endpoint dump from Universal-Commerce-Protocol/ucp', 'node content/ucp/facts/dump-facts.mjs'],
  ['Verify every capability ID, status, severity, header, and error code mentioned across lessons', 'npm run facts -- ucp'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function settingRow(names, [key, value, why]) {
  if (!key) return `<li class="set set--advice"><div class="set__head"><b>${esc(value)}</b></div><p>${esc(why)}</p></li>`;
  const entry = names?.[key];
  const badge = entry?.default ? `<span class="set__def" title="Verified reference">${esc(entry.default)}</span>` : '';
  return `<li class="set"><div class="set__head"><code>${esc(key)}</code><span class="set__eq">→</span><b>${esc(value)}</b>${badge}</div><p>${esc(why)}</p></li>`;
}

const column = (names, title, rows) =>
  `<section class="uc__col"><h3>${esc(title)}</h3><ul>${rows.map((r) => settingRow(names, r)).join('')}</ul></section>`;

export async function render(host, ctx) {
  const findLesson = (id) => ctx.lessons.find((l) => l.id === id);
  host.innerHTML = '<section class="hero"><div class="eyebrow">Cheatsheet</div><h1>UCP Protocol &amp; Integration Playbook</h1><p>Loading verified UCP v2026-08-25 and draft@6ebfda2 schema data…</p></section>';
  let names = null;
  let version = 'UCP v2026-08-25 + draft@6ebfda2';
  try {
    const data = await (await (ctx.fetch ?? fetch)(FACTS)).json();
    names = data.names;
    version = `${data.release} (+ draft@${String(data.draftSha ?? '').slice(0, 7)})`;
  } catch {}

  const lessonPill = (id) => {
    const l = findLesson(id);
    if (!l) return '';
    return l.planned
      ? `<span class="tag" title="Planned lesson">${esc(l.title)} · soon</span>`
      : `<a href="#/ucp/${esc(id)}/1">${esc(l.title)}</a>`;
  };

  host.innerHTML = `
    <section class="hero cheat__hero">
      <div class="eyebrow">Cheatsheet</div>
      <h1>UCP Protocol &amp; Integration Playbook</h1>
      <p>Diagnose discovery, checkout, payment, and signature failures fast, and pick the exact UCP capabilities and transports for your architecture (${esc(version)}).</p>
      <nav class="cheat__toc">${useCases.map((u) => `<a class="chapter tone-${u.tone}" href="#/ucp/cheatsheet/${u.id}">${esc(u.title)}</a>`).join('')}<button class="tool cheat__print" type="button" onclick="print()">Print</button></nav>
      ${names ? '' : '<p class="cheat__warn">The ground-truth JSON could not be loaded, so verified badges are hidden.</p>'}
    </section>

    ${useCases
      .map(
        (u) => `
      <article class="card uc" id="cheatsheet-${u.id}">
        <header class="uc__head">
          <span class="uc__mark tone-${u.tone}"></span>
          <div><h2>${esc(u.title)}</h2><p class="uc__when">${esc(u.when)}</p></div>
        </header>
        <p class="uc__goal"><b>Goal.</b> ${esc(u.goal)}</p>
        <div class="uc__cols">
          ${column(names, 'Protocol Rules', u.rules)}
          ${column(names, 'Wire Mechanisms', u.mechanisms)}
          ${column(names, 'Production Craft', u.practice)}
        </div>
        <p class="uc__watch"><b>Watch out.</b> ${esc(u.watch)}</p>
        <p class="uc__lessons"><span class="eyebrow">Lessons</span>${u.lessons.map(lessonPill).join('')}</p>
      </article>`,
      )
      .join('')}

    <section class="cheat__section">
      <h2>Capabilities, Transports &amp; Payment Handlers</h2>
      <p class="cheat__lead">Normative <code>v2026-08-25</code> surface alongside clearly badged <code>draft@6ebfda2</code> multi-vertical additions.</p>
      <div class="card cheat__table" style="margin-bottom: 14px;">
        <figcaption>Capability &amp; extension directory</figcaption>
        <table>
          <thead><tr><th>Identifier</th><th>Status</th><th>Role</th></tr></thead>
          <tbody>${MATRICES.capabilities.map(([a, b, c]) => `<tr><td><code>${esc(a)}</code></td><td><b>${esc(b)}</b></td><td>${esc(c)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="cheat__grid2">
        <figure class="card cheat__table">
          <figcaption>Transport binding picker</figcaption>
          <table>
            <thead><tr><th>Transport</th><th>Shape</th><th>Best fit</th></tr></thead>
            <tbody>${MATRICES.transports.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
        <figure class="card cheat__table">
          <figcaption>Payment handler archetype picker</figcaption>
          <table>
            <thead><tr><th>Archetype</th><th>Tokenization owner</th><th>Trade-off</th></tr></thead>
            <tbody>${MATRICES.handlers.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody>
          </table>
        </figure>
      </div>
    </section>

    <section class="cheat__section">
      <h2>Verified UCP Reference Enums &amp; Headers</h2>
      <p class="cheat__lead">${esc(version)}. Every capability ID, status enum, severity, HTTP header, and error code below is checked against <code>content/ucp/facts/ucp-v2026-08-25.json</code>.</p>
      <div class="cheat__grid2">
        ${reference
          .map(
            (group) => `<div class="card cheat__table cheat__ref"><table>
              <thead><tr><th>${esc(group.title)}</th><th>Verified value / meaning</th><th>Role</th></tr></thead>
              <tbody>${group.rows.map(([name, , what]) => `<tr><td><code>${esc(name)}</code></td><td class="cheat__def">${esc(names?.[name]?.default ?? 'verified')}</td><td>${esc(what)}</td></tr>`).join('')}</tbody>
            </table></div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="cheat__section">
      <h2>Verify Locally</h2>
      <p class="cheat__lead">Run the local zero-dependency Node protocol harness in <code>content/ucp/lab/</code> to observe Authority Binding, orphan pruning, REST/MCP parity, RFC 9421 signing, and UN/CEFACT sale-basis math.</p>
      <div class="card cheat__lab">${LAB.map(([what, cmd]) => `<div><span>${esc(what)}</span><pre>${esc(cmd)}</pre></div>`).join('')}</div>
    </section>`;
}

/** Entries for the search box: the page, and one per diagnostic card. */
export function search() {
  return [
    { title: 'Cheatsheet: UCP Protocol & Integration Playbook', text: 'ucp cheatsheet well-known capabilities checkout status error severity transport payment handler rfc 9421 signatures' },
    ...useCases.map((u) => ({
      title: u.title,
      text: `${u.title} ${u.when} ${[...u.rules, ...u.mechanisms, ...u.practice].map((r) => `${r[0] ?? ''} ${r[1]}`).join(' ')}`,
      anchor: u.id,
    })),
  ];
}

/**
 * Names this page shows, for `npm run facts -- ucp`. Every identifier and lesson link
 * must exist in `content/ucp/facts/ucp-v2026-08-25.json` and `content/ucp/subject.js`.
 */
export function factNames({ truth, lessons }) {
  const out = [];
  const check = (name, expectedScope, where) => {
    const entry = truth[name];
    if (!entry) out.push([name, where]);
    else if (expectedScope && entry.scope !== expectedScope) out.push([`${name} (expected ${expectedScope}, got ${entry.scope})`, where]);
    else out.push([name, where]);
  };
  for (const u of useCases) {
    for (const col of ['rules', 'mechanisms', 'practice']) {
      for (const [name, , , scope] of u[col]) if (name) check(name, scope ?? null, u.id);
    }
    for (const id of u.lessons) if (!lessons.some((l) => l.id === id)) out.push([`lesson ${id}`, u.id]);
  }
  for (const group of reference) for (const [name, scope] of group.rows) check(name, scope, 'reference');
  return out;
}
