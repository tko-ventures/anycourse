// Universal Commerce Protocol (UCP), from reverse-domain discovery and capability
// negotiation to REST/MCP/A2A/EP transports, shopping checkout, payment tokenization,
// AP2 mandates, RFC 9421 signing, and multi-vertical Food/Lodging drafts:
// 9 modules, 33 lessons (planned), grounded in UCP v2026-08-25 + draft main@6ebfda2.
// Everything about the subject lives in this folder: lessons/<id>.js, pages/*.js,
// facts/*, and lab/*.

export const meta = {
  id: 'ucp', // the folder's name and the URL (#/ucp); keep it stable once published (it keys saved progress)
  title: 'Universal Commerce Protocol',
  level: 'beginner', // where the subject starts: beginner, intermediate or advanced
  tone: 'orange', // slate blue green amber red violet teal orange pink
  blurb: 'Discovery via /.well-known/ucp, capability negotiation and extensions, REST/MCP/A2A/Embedded transports, shopping cart and checkout lifecycles, payment handlers and AP2 mandates, RFC 9421 signing, plus Food and Lodging drafts (v2026-08-25 & draft main@6ebfda2).',
  logo: `<svg class="logo" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
  <rect x="3" y="4" width="11" height="9" rx="2.5" fill="var(--orange-f)" stroke="currentColor" stroke-width="1.8"/>
  <rect x="18" y="4" width="11" height="9" rx="2.5" fill="var(--blue-f)" stroke="currentColor" stroke-width="1.8"/>
  <rect x="10.5" y="19" width="11" height="9" rx="2.5" fill="var(--teal-f)" stroke="currentColor" stroke-width="1.8"/>
  <path d="M14 8.5h4M9 13l4.5 6M23 13l-4.5 6" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="16" cy="8.5" r="1.4" fill="var(--accent)"/>
</svg>`,
};

// Modules, in the order a learner should take them. Lesson, module and page ids are
// unique within this subject (they are URLs: #/ucp/<lesson>/<step>, #/ucp/<page>).
export const modules = [
  {
    id: 'foundations',
    title: 'Foundations & Protocol Architecture',
    tone: 'slate',
    blurb: 'Why N×M agentic integrations fail, how reverse-domain namespaces bind authority, and how /.well-known/ucp discovery works.',
    lessons: [
      { id: 'why-ucp', title: 'Why UCP Exists: Solving N×M Agentic Commerce', planned: true },
      { id: 'namespaces-authority', title: 'Reverse-Domain Namespaces & Authority Binding', planned: true },
      { id: 'profiles-discovery', title: 'Discovery Profiles (/.well-known/ucp & UCP-Agent)', planned: true },
    ],
  },
  {
    id: 'negotiation',
    title: 'Negotiation, Schemas & Versioning',
    tone: 'blue',
    blurb: 'Intersecting capabilities, pruning orphan extensions, dynamic allOf schema composition, date-based release snapshots, and cross-cutting primitives.',
    lessons: [
      { id: 'capability-negotiation', title: 'Capability Intersection & Orphan Pruning', planned: true },
      { id: 'schema-composition', title: 'Dynamic Schema Composition & Extensions', planned: true },
      { id: 'versioning-snapshots', title: 'Release Snapshots, Versioning & requires', planned: true },
      { id: 'constraints-actions-policies', title: 'Primitives: Constraints, Actions, Policies & Units', planned: true },
    ],
  },
  {
    id: 'transports',
    title: 'Transports & Handoffs',
    tone: 'teal',
    blurb: 'Carrying identical commerce semantics over REST, MCP, A2A, the JSON-RPC Embedded Protocol, and stateless Permalinks.',
    lessons: [
      { id: 'rest-transport', title: 'REST Binding: Semantics, Headers & Idempotency', planned: true },
      { id: 'mcp-a2a-transports', title: 'AI-Native Transports: MCP & A2A Bindings', planned: true },
      { id: 'embedded-protocol', title: 'Embedded Protocol (EP): Delegated Checkout UI', planned: true },
      { id: 'permalink-handoff', title: 'Stateless Handoffs: continue_url & Permalinks', planned: true },
    ],
  },
  {
    id: 'catalog-cart',
    title: 'Catalog, Discovery & Cart',
    tone: 'green',
    blurb: 'Searching and looking up products with fractional sale-basis units, store locations, draft feeds/recommendations/Ask, and pre-checkout carts.',
    lessons: [
      { id: 'catalog-search-lookup', title: 'Catalog Search, Lookup & Sale-Basis Pricing', planned: true },
      { id: 'location-omnichannel', title: 'Store Locations, Operating Hours & Context', planned: true },
      { id: 'feeds-recommendations-ask', title: 'Catalog Feeds, Recommendations & Ask (Draft)', planned: true },
      { id: 'cart-lifecycle', title: 'Shopping Carts & Cart-to-Checkout Conversion', planned: true },
    ],
  },
  {
    id: 'checkout-orders',
    title: 'Checkout, Extensions & Orders',
    tone: 'orange',
    blurb: 'Driving the six-state checkout lifecycle, fulfillment, discounts, loyalty, consent, draft return policies, and post-purchase signed order webhooks.',
    lessons: [
      { id: 'checkout-state-machine', title: 'The Checkout State Machine & Error Severities', planned: true },
      { id: 'fulfillment-extension', title: 'Fulfillment: Shipping, BOPIS & Multi-Group Delivery', planned: true },
      { id: 'discounts-loyalty-consent', title: 'Discounts, Loyalty & Buyer Consent', planned: true },
      { id: 'purchase-options-returns', title: 'Purchase Options, Subscriptions & Return Policies (Draft)', planned: true },
      { id: 'order-webhooks', title: 'Orders, Signed Webhooks & Adjustments', planned: true },
    ],
  },
  {
    id: 'payments',
    title: 'Payments & Autonomous Authorization',
    tone: 'violet',
    blurb: 'Decoupling payment handlers from PCI scope, tokenization archetypes, 3DS2 authentication actions, AP2 mandates, split payments, and payment terms.',
    lessons: [
      { id: 'payment-trust-handlers', title: 'The Payment Trust Triangle & Payment Handlers', planned: true },
      { id: 'tokenization-archetypes', title: 'Tokenization & The Three Handler Archetypes', planned: true },
      { id: 'payment-auth-3ds', title: 'Payment Authentication (3DS2 / SCA) via Actions', planned: true },
      { id: 'ap2-splits-terms', title: 'AP2 Mandates, Split Payments & Payment Terms', planned: true },
    ],
  },
  {
    id: 'security',
    title: 'Identity, Security & Signing',
    tone: 'amber',
    blurb: 'Delegated OAuth 2.0 identity linking, permissionless RFC 9421 message signatures with JWK key rotation, and SSRF-safe profile fetching.',
    lessons: [
      { id: 'identity-linking', title: 'Identity Linking & Delegated OAuth 2.0', planned: true },
      { id: 'signatures-key-rotation', title: 'HTTP Message Signatures (RFC 9421) & Key Rotation', planned: true },
      { id: 'privacy-signals-ssrf', title: 'Signals, Attribution, Privacy & Safe Profile Fetching', planned: true },
    ],
  },
  {
    id: 'verticals',
    title: 'Multi-Vertical UCP: Food, Lodging & Custom Verticals',
    tone: 'pink',
    blurb: 'How UCP’s shared core powers Food checkout and Lodging booking drafts, and how to author and validate custom reverse-domain extensions.',
    lessons: [
      { id: 'food-checkout', title: 'Food Checkout: Dish Modifications, Fulfillment & Tips (Draft)', planned: true },
      { id: 'lodging-booking', title: 'Lodging Booking: Stays, Rate Plans & Cancellations (Draft)', planned: true },
      { id: 'extending-new-verticals', title: 'Authoring Custom Extensions & New Verticals', planned: true },
    ],
  },
  {
    id: 'systems',
    title: 'Production Engineering & Whole Systems',
    tone: 'red',
    blurb: 'End-to-end production designs for a UCP Business adapter and a multi-merchant AI platform, plus knowing when not to use UCP.',
    lessons: [
      { id: 'design-merchant-adapter', title: 'Whole System: Building a Production UCP Business', planned: true },
      { id: 'design-agentic-platform', title: 'Whole System: Building a Multi-Merchant AI Platform', planned: true },
      { id: 'when-not-ucp', title: 'When Not to Use UCP', planned: true },
    ],
  },
];

/** Extra pages of this subject, in the top bar and on its map: #/ucp/<id>. */
export const pages = [
  {
    id: 'cheatsheet',
    title: 'Cheatsheet',
    icon: 'table',
    blurb: 'Failure diagnostics, v2026-08-25 & draft@6ebfda2 capability matrix, transport/handler pickers, and RFC 9421 verification checklist.',
    nav: true,
    card: true,
    load: () => import('./pages/cheatsheet.js'),
  },
  { builtin: 'glossary' },
];

/** Packet kinds this subject adds to (or relabels in) engine/kinds.js. */
export const kinds = {
  profile: { shape: 'diamond', tone: 'teal', label: 'profile / schema' },
  ucp: { shape: 'sq', tone: 'orange', label: 'UCP payload' },
  token: { shape: 'ring', tone: 'violet', label: 'payment token / VDC' },
  sig: { shape: 'dot', tone: 'amber', label: 'signed / auth header' },
  hook: { shape: 'sq', tone: 'pink', label: 'webhook / event' },
};

/** Ground truth for `npm run facts` and `npm run content`, dumped from Universal-Commerce-Protocol/ucp. */
export const facts = {
  source: 'facts/ucp-v2026-08-25.json',
  pattern: 'dev\\.ucp\\.[a-z0-9_]+(?:\\.[a-z0-9_]+)*|UCP-Agent|Signature-Input|Content-Digest|Idempotency-Key|Request-Id|X-API-Key|Signature-Agent|requires_escalation|ready_for_complete|complete_in_progress|requires_buyer_input|requires_buyer_review|continue_url|\\$requestConstraints|map_order|supported_versions|payment_handlers|available_instruments|ucp_request|ucp_response|request_constraints|(?:ec|action)\\.(?:ready|start|complete|auth|error|done)|invalid_profile_url|profile_unreachable|profile_malformed|version_unsupported|capabilities_incompatible|signature_missing|signature_invalid|key_not_found|digest_mismatch|algorithm_unsupported|com\\.google\\.pay|dev\\.shopify\\.shop_pay',
  allow: [],
  ignore: '',
};

/** Canonical claims across lessons so verified protocol facts cannot drift apart (npm run content). */
export const claims = [
  { id: 'checkout-statuses', pattern: 'checkout\\s+status(?:es)?[^.\\n]{0,35}?(\\d+)\\s+(?:values|states|statuses)', value: '6' },
  { id: 'sig-rfc', pattern: 'HTTP\\s+Message\\s+Signatures[^.\\n]{0,35}?RFC\\s+(\\d+)', value: '9421' },
  { id: 'digest-rfc', pattern: 'Content-Digest[^.\\n]{0,35}?RFC\\s+(\\d+)', value: '9530' },
  { id: 'well-known-path', pattern: 'well-known\\s+(?:URI|path)[^.\\n]{0,35}?(/.well-known/ucp)', value: '/.well-known/ucp' },
];
