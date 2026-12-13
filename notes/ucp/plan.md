# Universal Commerce Protocol (UCP) — Course Plan & Shared World

## 1. Scope, Version Pins & Ground-Truth Plan

- **Primary Specification Source:** `https://ucp.dev/` (`Universal-Commerce-Protocol/ucp` GitHub repository).
- **Normative Release Baseline:** **`v2026-08-25`** (`https://ucp.dev/2026-08-25/`, currently served as `ucp.dev/latest/`, git tag `v2026-08-25`, tag object `1c225995e9db9808c23fc6440fc70f38b27d914a`). Every schema field, capability ID, enum, transport binding, header, and wire rule in core lessons is pinned to `v2026-08-25`.
- **Expanded Draft Baseline:** **`main@6ebfda2aa3675c38a11c048cac85185eab9fbc3f`** (`2026-12-11`, `https://ucp.dev/draft/`).
  - Draft capabilities added after `v2026-08-25` (`dev.ucp.food.checkout`, `dev.ucp.food.fulfillment`, `dev.ucp.food.tip`, `dev.ucp.lodging.booking`, `dev.ucp.lodging.policy.cancellation`, `dev.ucp.common.ask`, `dev.ucp.common.feed`, `dev.ucp.shopping.catalog.feed`, `dev.ucp.shopping.catalog.recommendations`, `dev.ucp.shopping.policy.return`, `dev.ucp.shopping.purchase_options`) are explicitly scoped to dedicated clearly-badged **`(Draft)`** lessons (`feeds-recommendations-ask`, `purchase-options-returns`, `food-checkout`, `lodging-booking`) plus forward-looking notes in `extending-new-verticals`, citing `draft (main@6ebfda2)` in their setup step so readers never confuse draft contracts with `v2026-08-25`.
- **Empirical Ground Truth (`content/ucp/facts/` & `content/ucp/lab/`):**
  - `content/ucp/facts/dump-facts.mjs` fetches JSON Schemas (`source/schemas/**/*.json`), OpenAPI/OpenRPC service specs (`source/services/**`), and tokenization handler specs (`source/handlers/tokenization/openapi.json`) from both `v2026-08-25` and `main@6ebfda2`, outputting `content/ucp/facts/ucp-v2026-08-25.json`.
  - `content/ucp/lab/run-experiments.mjs` runs reproducible local protocol verifications (Authority Binding derivation, Capability Intersection + orphan pruning, REST vs MCP checkout lifecycle equivalence + minor-unit totals + `request_constraints`, RFC 9421 Ed25519/ES256 request/webhook signatures + JWK key rotation + tamper rejection, and sale-basis integer step arithmetic).
- **Audience:** Backend, payments, and AI-platform engineers familiar with HTTP/JSON, OAuth 2.0 basics, and API design who want wire-level mastery of building UCP Businesses, Platforms, or Payment Handlers.
- **Structure:** 9 modules, 33 lessons (10–12 steps each, 4–5 quiz questions each), interactive Cheatsheet (`content/ucp/pages/cheatsheet.js`), auto-generated Glossary (`#/ucp/glossary`), ground-truth dump (`content/ucp/facts/`), and executable local lab (`content/ucp/lab/`).

---

## 2. One Shared World: Hearth & Roam

Every lesson follows one connected cast operating across B2C retail, omnichannel pickup, café food service, and partner lodging:

- **Business (Merchant of Record):** **Hearth & Roam** (`hearthandroam.example`, publishing `/.well-known/ucp`) — specialty coffee roaster and outdoor-gear retailer selling:
  - physical shipped gear (pour-over kettles, insulated thermoses, camp mugs),
  - weight-priced whole-bean coffee sold in gram increments (`scale` / sale-basis units),
  - 3 neighborhood café & pickup stores (store search/lookup, deterministic operating hours, BOPIS, and prepared café orders for the Food draft vertical),
  - loyalty points, promo codes, gift cards, subscriptions, and high-value orders (discounts, loyalty, split payments, 3DS2 challenges, payment terms, and autonomous AP2 mandates).
- **Partner Lodging Business:** **Pinecrest Lodge** (`pinecrest.example`, used in `lodging-booking` Draft lesson) — mountain cabin & boutique hotel sharing Hearth & Roam’s partner eco-trail package.
- **Platform (AI Agent / Consumer Surface):** **Compass** — AI shopping assistant acting on behalf of shopper **Maya**.
- **Credential Provider (CP):** **VaultPay** — digital wallet and credential vault issuing single-use payment tokens and signed AP2 Verifiable Digital Credential (VDC) mandates.
- **Payment Service Provider (PSP):** **ClearSettle** — Hearth & Roam’s acquiring processor under a bilateral merchant agreement.

Icons and tones stay fixed across all 33 lessons (only valid glyphs from `engine/icons.js`):

| Cast / Concept | Drawn as |
| --- | --- |
| Shopper (Maya) / Guest / Buyer | `icon: 'user'` or `'users'`, `tone: 'slate'` |
| Platform / AI Agent (Compass) | `icon: 'globe'` or `'phone'`, `tone: 'blue'` |
| Business / Merchant of Record (Hearth & Roam / Pinecrest) | `icon: 'cart'` or `'service'`, `tone: 'orange'` |
| Discovery Profile / Schema / Policy / Manifest / Feed | `icon: 'file'` or `'registry'`, `tone: 'teal'` |
| Negotiation / Router / Transport Adapter (REST, MCP, A2A, EP) | `icon: 'split'`, `'merge'`, or `'connector'`, `tone: 'blue'` |
| Credential Provider (VaultPay) / Wallet / Tokenizer | `icon: 'key'` or `'lock'`, `tone: 'violet'` |
| Payment Service Provider (ClearSettle) / Bank / Acquirer | `icon: 'bank'` or `'card'`, `tone: 'green'` |
| Auth / RFC 9421 Verifier / OAuth IdP / 3DS ACS / Consent | `icon: 'shield'`, `tone: 'amber'` |
| Fulfillment / Carrier / Pickup Store / Location | `icon: 'truck'` or `'box'`, `tone: 'teal'` |
| Webhooks / Notifications / Order Events / Signals | `icon: 'bell'` or `'stream'`, `tone: 'pink'` |
| Database / Store / Catalog Index / Order Ledger | `icon: 'db'` or `'table'`, `tone: 'violet'` |
| Boundaries (Platform / Business / PCI / Sandbox / Iframe) | `zone(...)` in `slate`, `blue`, `orange`, `violet`, `amber` |
| Failure / Rejection / Tamper / Escalation Block / Invalid Sig | `tone: 'red'` / `state: 'down'` (failures only) |

Custom packet `kinds` in `content/ucp/subject.js`:
- `profile`: `{ shape: 'diamond', tone: 'teal', label: 'profile / schema' }`
- `ucp`: `{ shape: 'sq', tone: 'orange', label: 'UCP payload' }`
- `token`: `{ shape: 'ring', tone: 'violet', label: 'payment token / VDC' }`
- `sig`: `{ shape: 'dot', tone: 'amber', label: 'signed / auth header' }`
- `hook`: `{ shape: 'sq', tone: 'pink', label: 'webhook / event' }`

Red is reserved strictly for failures, blocked transitions, tampered signatures, SSRF rejections, and error states.

---

## 3. Ground-Truth & Lab Blueprint (Step 2)

1. **`content/ucp/facts/dump-facts.mjs` → `content/ucp/facts/ucp-v2026-08-25.json`:**
   - Pulls authoritative schemas & service files from `Universal-Commerce-Protocol/ucp` tag `v2026-08-25` plus draft additions from `main@6ebfda2aa3675c38a11c048cac85185eab9fbc3f`.
   - Records every `dev.ucp.*` capability/extension/service name, `extends` targets, transport bindings, status enums, error severity enums, normative headers, and key protocol tokens (`continue_url`, `request_constraints`, `map_order`, `supported_versions`, `payment_handlers`, `ucp_request`, `ucp_response`, `com.google.pay`, `dev.shopify.shop_pay`).
2. **`content/ucp/lab/run-experiments.mjs` & `README.md`:**
   - Pure Node 18+ local test harness (no external SaaS credentials, ephemeral localhost HTTP server) running 5 verified protocol experiments recorded in `notes/ucp/lab.md`.
3. **`content/ucp/pages/cheatsheet.js`:**
   - Browser-safe ES module (zero `node:` imports) exporting `factNames({ truth, lessons, subject })`, displaying diagnostic failure cards, capability matrix (`v2026-08-25` vs `draft@6ebfda2`), checkout state machine & severity guide, transport & payment-handler pickers, and RFC 9421 signing checklist.

---

## 4. Complete Module & Lesson Map (9 Modules · 33 Lessons)

### Module 01 · Foundations & Protocol Architecture (`foundations` · `slate`)
1. `why-ucp` — **Why UCP Exists: Solving N×M Agentic Commerce** (`beginner` · 10 steps · 4 quiz)
   - *Why here:* Establishes the problem UCP solves before introducing any syntax: brittle DOM scrapers and custom N×M merchant integrations break every time an AI platform adds a store, whereas UCP introduces standardized discovery, transport-agnostic capabilities, and a 4-actor trust architecture keeping the Business as Merchant of Record.
   - *Metrics:* Integrations (`links`, `better: 'lower'`), Breakage risk (`breaks`, `better: 'lower'`), Checkout success (`okPct`, %, `better: 'higher'`), MoR control (`mor`).
2. `namespaces-authority` — **Reverse-Domain Namespaces & Authority Binding** (`beginner` · 10 steps · 4 quiz)
   - *Why here:* Before reading any profile JSON, learners must understand how UCP names capabilities without a central registry (`{reverse-domain}.{service}.{capability}`) and how host-based Authority Binding proves namespace provenance (not trust).
   - *Metrics:* Central lookups (`regCalls`, `better: 'lower'`), Name collisions (`clash`, `better: 'lower'`), Spoofed schemas (`spoof`, `better: 'lower'`), Provenance (`prov`).
3. `profiles-discovery` — **Discovery Profiles (`/.well-known/ucp` & `UCP-Agent`)** (`beginner` · 10 steps · 4 quiz)
   - *Why here:* Explains how Compass finds Hearth & Roam’s capabilities and JWK signing keys at `/.well-known/ucp`, and how Compass declares its own profile URL via the `UCP-Agent` header so negotiation can begin.
   - *Metrics:* Discovery RTTs (`rtts`, `better: 'lower'`), Cache hit (`cachePct`, %, `better: 'higher'`), Keys resolved (`keys`), Profile state (`state`).

### Module 02 · Negotiation, Schemas & Versioning (`negotiation` · `blue`)
4. `capability-negotiation` — **Capability Intersection & Orphan Pruning** (`beginner` · 10 steps · 4 quiz)
   - *Why here:* Discovery yields two profiles; next is the deterministic intersection algorithm that computes active capabilities, enforces exact version matches, prunes orphan extensions whose parent failed, and declares active sets in response `ucp` metadata (`map_order`).
   - *Metrics:* Advertised caps (`adv`), Active caps (`active`), Pruned orphans (`pruned`, `better: 'lower'`), Payload drift (`drift`, `better: 'lower'`).
5. `schema-composition` — **Dynamic Schema Composition & Extensions** (`intermediate` · 11 steps · 4 quiz)
   - *Why here:* Shows how negotiated capabilities dynamically compose schemas via `extends` and `allOf`, how `ucp_request`/`ucp_response` directional annotations trim payloads, and why Hearth & Roam uses `1 + N` extension validation layers instead of `2^N` permutations.
   - *Metrics:* Schema combinations (`combos`, `better: 'lower'`), Validation layers (`layers`), Extra bytes (`extraB`, B, `better: 'lower'`), Schema valid (`valid`).
6. `versioning-snapshots` — **Release Snapshots, Versioning & `requires`** (`intermediate` · 10 steps · 4 quiz)
   - *Why here:* Explains UCP’s date-based `YYYY-MM-DD` release snapshots (`v2026-08-25`), `supported_versions` leaf profiles for older dates, safe backwards-compatible backports vs breaking changes, and third-party extension `requires` range constraints.
   - *Metrics:* Active UCP date (`ver`), Skew errors (`skew`, `better: 'lower'`), Backport break (`breaks`, `better: 'lower'`), Extensions valid (`extOk`).
7. `constraints-actions-policies` — **Primitives: Constraints, Actions, Policies & Units** (`intermediate` · 11 steps · 4 quiz)
   - *Why here:* Covers the cross-cutting building blocks baked into `v2026-08-25` across shopping, cart, and catalog before diving into transports: response-carried `ucp.request_constraints` (`anyOf` + JSONPath), horizontal `actions{}` maps, declarative `policies[]`, minor-unit integer cents, and sale-basis `scale` steps.
   - *Metrics:* Wasted retries (`retries`, `better: 'lower'`), Rounding error (`centErr`, ¢, `better: 'lower'`), Pending actions (`actions`), Policy clear (`policyOk`).

### Module 03 · Transports & Handoffs (`transports` · `teal`)
8. `rest-transport` — **REST Binding: Semantics, Headers & Idempotency** (`beginner` · 10 steps · 4 quiz)
   - *Why here:* Teaches UCP’s core HTTP transport binding first (`UCP-Agent`, `Idempotency-Key`, `Request-Id`, `ucp.status`, OpenAPI routes, and error envelopes) so retries under flaky mobile networks never double-charge Maya.
   - *Metrics:* Duplicate orders (`dups`, `better: 'lower'`), HTTP round trips (`rtts`), Error clarity (`errCode`), Retry safe (`safe`).
9. `mcp-a2a-transports` — **AI-Native Transports: MCP & A2A Bindings** (`intermediate` · 10 steps · 4 quiz)
   - *Why here:* Contrasts how the exact same negotiated business logic runs over Model Context Protocol (`mcp.openrpc.json` tool calls with `_meta` profile URI) and Agent2Agent (`a2a` message extensions) with identical payloads and errors.
   - *Metrics:* Core handlers (`handlers`, `better: 'lower'`), Payload parity (`parityPct`, %, `better: 'higher'`), Active binding (`binding`), Logic drift (`drift`, `better: 'lower'`).
10. `embedded-protocol` — **Embedded Protocol (EP): Delegated Checkout UI** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* When structured REST/MCP calls cannot capture bespoke merchant UX (custom engraving, age/terms, 3DS modal), UCP delegates cleanly to an embedded merchant iframe/WebView via JSON-RPC 2.0 (`ec.ready` handshake and typed lifecycle messages).
    - *Metrics:* Escalation dropoff (`dropPct`, %, `better: 'lower'`), Host isolation (`isolated`), Custom fields (`fields`), Handshake (`state`).
11. `permalink-handoff` — **Stateless Handoffs: `continue_url` & Permalinks** (`beginner` · 10 steps · 4 quiz)
    - *Why here:* Completes the transport toolbox with zero-session entry and fallback: `continue_url` handoffs when no EP host exists, and `dev.ucp.shopping.permalink` compact item paths (`continue_to`, UCP query fields) for one-click web cart/checkout links.
    - *Metrics:* Pre-session RTTs (`rtts`, `better: 'lower'`), Handoff state (`state`), Preserved items (`items`), Fallback (`fallback`).

### Module 04 · Catalog, Discovery & Cart (`catalog-cart` · `green`)
12. `catalog-search-lookup` — **Catalog Search, Lookup & Sale-Basis Pricing** (`beginner` · 10 steps · 4 quiz)
    - *Why here:* Moves into the commerce journey itself: Maya searches Hearth & Roam’s catalog (`dev.ucp.shopping.catalog.search` & `lookup`), resolves product variants, and buys whole-bean coffee using exact sale-basis integer steps (`unit` + `scale` + `increment`) without floating-point errors.
    - *Metrics:* Query precision (`precPct`, %, `better: 'higher'`), Weight error (`errG`, g, `better: 'lower'`), Variants checked (`vars`), Price cents (`cents`).
13. `location-omnichannel` — **Store Locations, Operating Hours & Context** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* Connects physical retail into catalog/cart: Compass uses `dev.ucp.common.location.search` & `lookup` to find nearby Hearth & Roam cafés, evaluate deterministic operating hours + holiday exceptions, and inject store context into local pickup availability.
    - *Metrics:* Nearby stores (`stores`), Closed-store hits (`closedErr`, `better: 'lower'`), Distance (`km`, km, `better: 'lower'`), Context bound (`ctxOk`).
14. `feeds-recommendations-ask` — **Catalog Feeds, Recommendations & Ask (Draft)** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* Explicitly badged **`Draft (main@6ebfda2)`**. Shows how UCP scales beyond synchronous search/lookup with bulk snapshot feeds (`dev.ucp.common.feed` / `dev.ucp.shopping.catalog.feed`), related-item upsells (`dev.ucp.shopping.catalog.recommendations`), and natural-language Q&A (`dev.ucp.common.ask`) grounded by structured policy links.
    - *Metrics:* Sync calls (`calls`, `better: 'lower'`), Feed integrity (`snapOk`), Grounded answers (`grounded`), Upsell matches (`recs`).
15. `cart-lifecycle` — **Shopping Carts & Cart-to-Checkout Conversion** (`beginner` · 10 steps · 4 quiz)
    - *Why here:* Explains why `dev.ucp.shopping.cart` exists separately from Checkout: Maya gathers items across sessions without triggering payment handler selection, tax computation, or inventory holds—then cleanly converts the cart into a checkout session.
    - *Metrics:* Tax/PSP calls (`pspCalls`, `better: 'lower'`), Cart items (`items`), Orphan items (`lost`, `better: 'lower'`), Stage (`stage`).

### Module 05 · Checkout, Extensions & Orders (`checkout-orders` · `orange`)
16. `checkout-state-machine` — **The Checkout State Machine & Error Severities** (`beginner` · 12 steps · 5 quiz)
    - *Why here:* Heart of shopping execution: `dev.ucp.shopping.checkout` transitions (`incomplete` → `requires_escalation` → `ready_for_complete` → `complete_in_progress` → `completed` / `canceled`) driven by the 4 error severities (`recoverable`, `requires_buyer_input`, `requires_buyer_review`, `unrecoverable`) and warning presentation rules.
    - *Metrics:* Status (`status`), Blocking errors (`errs`, `better: 'lower'`), Escalations (`esc`), Order state (`order`).
17. `fulfillment-extension` — **Fulfillment: Shipping, BOPIS & Multi-Group Delivery** (`intermediate` · 11 steps · 4 quiz)
    - *Why here:* Adds `dev.ucp.shopping.fulfillment` onto checkout: destinations, available methods (shipping vs pickup at Hearth & Roam Mission café), merchant-computed fulfillment groups, option selection, expectations, and multi-shipment splitting.
    - *Metrics:* Fulfillment groups (`groups`), Shipping cents (`shipCents`), ETA days (`etaDays`, days, `better: 'lower'`), Ready (`ready`).
18. `discounts-loyalty-consent` — **Discounts, Loyalty & Buyer Consent** (`intermediate` · 11 steps · 4 quiz)
    - *Why here:* Layers three real-world checkout extensions together: promo codes & `request_constraints`-locked discounts (`dev.ucp.shopping.discount`), member points/tiers (`dev.ucp.common.loyalty`), and reverse-DNS GDPR/CCPA consent signals (`dev.ucp.shopping.buyer_consent`).
    - *Metrics:* Applied discount (`discCents`, ¢, `better: 'higher'`), Loyalty pts (`pts`, `better: 'higher'`), Consent gaps (`gaps`, `better: 'lower'`), Checkout total (`totalCents`, ¢).
19. `purchase-options-returns` — **Purchase Options, Subscriptions & Return Policies (Draft)** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* Explicitly badged **`Draft (main@6ebfda2)`**. Covers recurring coffee bean subscriptions / rent-vs-buy options (`dev.ucp.shopping.purchase_options`) and machine-readable return windows & restocking fees (`dev.ucp.shopping.policy.return`) surfaced across catalog, cart, checkout, and order.
    - *Metrics:* Purchase modes (`modes`), Return window (`retDays`, days), Policy clarity (`clear`), Subscription cycle (`cadence`).
20. `order-webhooks` — **Orders, Signed Webhooks & Adjustments** (`intermediate` · 11 steps · 4 quiz)
    - *Why here:* Completes checkout into post-purchase lifecycle: `dev.ucp.shopping.order` turns mutable checkout lines into immutable order line items, tracks carrier `expectations` & `fulfillment` events, handles partial refunds/cancellations via append-only `adjustments[]`, and verifies signed order webhooks.
    - *Metrics:* Line items (`lines`), Fulfillment events (`events`), Refunded cents (`refundCents`, ¢), Webhook verified (`verified`).

### Module 06 · Payments & Autonomous Authorization (`payments` · `violet`)
21. `payment-trust-handlers` — **The Payment Trust Triangle & Payment Handlers** (`beginner` · 10 steps · 4 quiz)
    - *Why here:* Separates roles cleanly before touching tokens: the 3 bilateral trust edges (Business↔CP/PSP, Platform↔CP, Platform↔Business), why Payment Handlers (`com.google.pay`, `dev.shopify.shop_pay`) are specifications rather than actors, PCI-DSS scope reduction, and the rule that credentials flow Platform → Business and are never echoed back.
    - *Metrics:* PCI scope (`pci`, `better: 'lower'`), Trust edges (`edges`), Echo leaks (`leaks`, `better: 'lower'`), Handlers offered (`handlers`).
22. `tokenization-archetypes` — **Tokenization & The Three Handler Archetypes** (`intermediate` · 11 steps · 4 quiz)
    - *Why here:* Walks `POST /tokenize` and `POST /detokenize`, polymorphic token binding across verticals/identities, and compares UCP’s 3 canonical handler patterns: Processor Tokenizer, Platform Tokenizer, and Encrypted Credential.
    - *Metrics:* Raw PAN exposure (`panExp`, `better: 'lower'`), Token hops (`hops`), Binding match (`bound`), Auth success (`ok`).
23. `payment-auth-3ds` — **Payment Authentication (3DS2 / SCA) via Actions** (`intermediate` · 11 steps · 4 quiz)
    - *Why here:* Shows how `dev.ucp.common.payment.authentication` handles Strong Customer Authentication (PSD2 / 3DS2) without baking card-network UI into core checkout: hidden Device Data Collection actions, visible 3DS Challenge actions over Embedded Protocol, ready handshakes, declines, and buyer dismissal.
    - *Metrics:* SCA compliance (`sca`), Challenge step (`stage`), Fraud rate (`fraudPct`, %, `better: 'lower'`), Checkout status (`status`).
24. `ap2-splits-terms` — **AP2 Mandates, Split Payments & Payment Terms** (`advanced` · 11 steps · 4 quiz)
    - *Why here:* Covers advanced payment capabilities in `v2026-08-25`: autonomous delegated shopping with `dev.ucp.common.payment.ap2_mandate` (checkout signing, JCS canonicalization, session locking, Cart/Payment VDC mandates), `dev.ucp.common.payment.split_payments` (gift card + loyalty + credit card processing order & failure atomicity), and `dev.ucp.common.payment.terms` (deposits & deferred schedules).
    - *Metrics:* Mandate valid (`mandateOk`), Instruments (`insts`), Due now (`dueCents`, ¢), Deferred (`defCents`, ¢).

### Module 07 · Identity, Security & Signing (`security` · `amber`)
25. `identity-linking` — **Identity Linking & Delegated OAuth 2.0** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* Explains how Maya links her Hearth & Roam member account to Compass via `dev.ucp.common.identity_linking` (`/.well-known/oauth-authorization-server`, OAuth scopes, delegated IdPs, and business-populated member fields on checkout).
    - *Metrics:* Shared passwords (`pwds`, `better: 'lower'`), Active scopes (`scopes`), Member pricing (`memberOk`), Token state (`tok`).
26. `signatures-key-rotation` — **HTTP Message Signatures (RFC 9421) & Key Rotation** (`intermediate` · 11 steps · 4 quiz)
    - *Why here:* Deep-dives permissionless cryptographic identity: signing REST requests, responses, and order webhooks with `Signature-Input`, `Signature`, and `Content-Digest` (`RFC 9421`), resolving `keyid` → `keys[].kid` in `/.well-known/ucp`, zero-downtime key rotation, and WBA interop.
    - *Metrics:* Pre-shared secrets (`secrets`, `better: 'lower'`), Tamper caught (`caught`), Key overlap (`kids`), Latency (`verifyMs`, ms, `better: 'lower'`).
27. `privacy-signals-ssrf` — **Signals, Attribution, Privacy & Safe Profile Fetching** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* Hardens real-world deployments: minimal `signals` (device/session fraud signals without tracking bloat), marketing `attribution` (explicit attribution tracking), data minimization across Platform/Business/CP boundaries, and SSRF-safe profile fetching (DNS rebinding, private IP blocking, HTTP cache `max-age` revalidation).
    - *Metrics:* SSRF blocked (`ssrfBlk`), PII over-shared (`piiLeak`, `better: 'lower'`), Cache fresh (`cacheOk`), Fraud score (`risk`, `better: 'lower'`).

### Module 08 · Multi-Vertical UCP: Food, Lodging & Custom Verticals (`verticals` · `pink`)
28. `food-checkout` — **Food Checkout: Dish Modifications, Fulfillment & Tips (Draft)** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* Explicitly badged **`Draft (main@6ebfda2)`**. Applies UCP to prepared café orders at Hearth & Roam’s Mission Roastery: `dev.ucp.food.checkout` single-establishment scoping, structured dish `modifications` & `preferences`, `dev.ucp.food.fulfillment` (ASAP vs scheduled pickup/delivery), and `dev.ucp.food.tip` (server-defined tip options + custom tip adjustments).
    - *Metrics:* Dish modifiers (`mods`), Tip cents (`tipCents`, ¢), Prep window (`prepMin`, min), Kitchen sync (`state`).
29. `lodging-booking` — **Lodging Booking: Stays, Rate Plans & Cancellations (Draft)** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* Explicitly badged **`Draft (main@6ebfda2)`**. Books Maya’s weekend cabin stay at partner Pinecrest Lodge via `dev.ucp.lodging.booking`: room occupancy & guest assignment, rate plans, deposit/check-in payment schedules (reusing `dev.ucp.common.payment.terms`), and structured `dev.ucp.lodging.policy.cancellation` penalties.
    - *Metrics:* Stay nights (`nights`), Deposit due (`depCents`, ¢), Cancel tier (`tier`), Booking status (`status`).
30. `extending-new-verticals` — **Authoring Custom Extensions & New Verticals** (`advanced` · 11 steps · 4 quiz)
    - *Why here:* Teaches practitioners how to extend UCP themselves following `schema-authoring.md` and `overview/index.md`: picking reverse-domain names under your own domain, writing `extends` + `$defs` compositions, declaring `requires` ranges, avoiding root-array schema traps, and publishing versioned artifacts with conformance tests.
    - *Metrics:* Breaking conflicts (`breaks`, `better: 'lower'`), Schema checks (`checks`), Authority pass (`authOk`), Custom fields (`extFields`).

### Module 09 · Production Engineering & Whole Systems (`systems` · `red`)
31. `design-merchant-adapter` — **Whole System: Building a Production UCP Business** (`advanced` · 11 steps · 4 quiz)
    - *Why here:* First capstone: designs Hearth & Roam’s production UCP adapter end to end from one `profile.json` → `ucp-schema` OpenAPI + `1 + N` extension validation layers → unified REST + MCP + EP handlers → idempotent checkout/order DB + signed webhook dispatcher + conformance test suite.
    - *Metrics:* Validation layers (`layers`), Duplicated logic (`dups`, `better: 'lower'`), Payment reliability (`relPct`, %, `better: 'higher'`), Test coverage (`covPct`, %, `better: 'higher'`).
32. `design-agentic-platform` — **Whole System: Building a Multi-Merchant AI Platform** (`advanced` · 11 steps · 4 quiz)
    - *Why here:* Second capstone: designs Compass across thousands of merchants — SSRF-hardened profile fetcher & cache, capability negotiation & dynamic schema binding, transport routing (REST vs MCP vs EP vs `continue_url` fallback), VaultPay tokenization + 3DS/AP2 handling, and order webhook ingestion.
    - *Metrics:* Merchants onboarded (`merchants`, `better: 'higher'`), Custom adapters (`custom`, `better: 'lower'`), Escalation save (`savePct`, %, `better: 'higher'`), Checkout latency (`latMs`, ms, `better: 'lower'`).
33. `when-not-ucp` — **When Not to Use UCP** (`intermediate` · 10 steps · 4 quiz)
    - *Why here:* Closes the course with sharp architectural judgment: when UCP adds unnecessary ceremony vs when it wins (closed single-vendor consumer apps, ultra-high-frequency bilateral B2B EDI/ERP sync, bespoke highly interactive configurators better suited to direct web + `continue_url`, or thin raw MCP wrappers over 1 store).
    - *Metrics:* Protocol overhead (`overhead`, `better: 'lower'`), Lock-in risk (`lockIn`, `better: 'lower'`), Build effort (`days`, days, `better: 'lower'`), Fit score (`fit`).

---

## 5. Quality Gates & Commit Strategy

- Branch: `feat/ucp-course` (commit after Step 1, Step 2, every 2–3 written lessons, and every per-module review).
- Write batches of **2–3 lessons max** (`AGENTS.md`). Run `npm run validate -- ucp/<id>`, `npm run facts -- ucp`, `npm run content -- ucp/<id> --all`, inspect desktop (`all`) + mobile (`--size 390x844`) PNGs, clean `shots/`, then commit.
- Review each completed module with an **independent reviewer** subagent per `docs/REVIEW.md`, writing review notes to `notes/ucp/reviews/<id>.md`, applying fixes, verifying, cleaning `shots/`, and committing.
- Final commit sets showcase banner in `content/ucp/subject.js`, runs `npm run banners`, updates `README.md`, verifies clean `shots/`, and passes full `npm run check`.
