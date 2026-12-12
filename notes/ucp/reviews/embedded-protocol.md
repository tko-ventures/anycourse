# Review: `ucp/embedded-protocol` — Embedded Protocol (EP): Delegated Checkout UI

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/embedded-protocol.md` (§Transport & Messaging, §Communication Channels, §Message Patterns, §Error Codes, §Security)
  - `docs/specification/shopping/checkout/embedded.md` (§Discovery, §Loading an Embedded Checkout URL, §Delegation, §Message API Reference, §Payment Extension, §Window Extension, §Security & Error Handling)
  - `docs/specification/overview/index.md` (§Transport Layer — EP, §Error Handling)
  - `source/services/shopping/embedded.openrpc.json`
  - `source/schemas/transports/{embedded_config,embedded_message}.json`

## Findings & Fixes

1. **`npm run content` `long-text@step 6` review item (`checks.ignore` justified):**
   - *Before → After:* `npm run content -- ucp --all` flagged `long-text@step 6: token ec.payment.instruments_change_request,` (38 chars with trailing comma). Because `ec.payment.instruments_change_request` is the exact literal 37-character UCP OpenRPC method name in `source/services/shopping/embedded.openrpc.json` and `embedded.md`, shortening or splitting it would misstate the wire API. Kept the literal method name intact and added `checks: { ignore: ['long-text@step 6'] }` with an inline comment.
2. **Per-checkout service config field phrasing (`#step 1`):**
   - *Before → After:* `#step 1` prose wrote `"whose <code>embedded_config</code> <code>delegate[]</code> lists allowed host delegations"`, whereas `embedded.md` (§Per-Checkout Configuration) puts `delegate[]` under `config.delegate` (validated by schema `embedded_config.json`), matching the step's own callout (`config.delegate`). Updated `#step 1` to `"whose <code>config.delegate[]</code> lists allowed host delegations"`.
3. **Link label crowding in `#step 6` (`reqDel` vs `resDel`):**
   - *Visual evidence:* Desktop and mobile PNGs (`ucp--embedded-protocol--6.png`, `--6.dark.png`) showed the `_request (id)` label pill sitting tight against the horizontal `PUT cred` line underneath it.
   - *Before → After:* Adjusted `reqDel` elbow/label placement (`mid: 0.24, labelAt: 0.78` → `mid: 0.65, labelAt: 0.35`) so `_request (id)` sits cleanly on the upper horizontal segment (`y ≈ 116`) well above `PUT cred` (`y ≈ 220`). Verified via re-shot `--6.png` and `--6.dark.png`.
4. **Quiz 4 option length balance (`quiz[3]`):**
   - *Before → After:* Tightened correct option 2 from 145 chars (`[109, 108, 145, 124]`) to 126 chars (`[109, 108, 126, 124]`) for closer option length balance without altering technical meaning.

## Verified Without Changes

- **Protocol facts:**
  - **Discovery & `ec_*` query parameters (`#step 1`, `#step 3`):** Per-checkout `services["dev.ucp.shopping"][transport=embedded].config.delegate`, `ec_version` (required `YYYY-MM-DD`), `ec_delegate` (comma-delimited), `ec_auth`, `ec_color_scheme` (`light | dark`), `postMessage` / `MessageChannel`, and native globals `EmbeddedCheckoutProtocolConsumer` / `EmbeddedCheckoutProtocol` verified against `embedded.md`, `embedded-protocol.md`, and `embedded_config.json`.
  - **Handshake & delegation subset chain (`#step 4`, `quiz 1`):** `config.delegate ⊇ ec_delegate ⊇ ec.ready delegate`, `upgrade.port` requiring discarding other response fields and resending `ec.ready` over the `MessagePort`, and `ec.start` notification carrying full `checkout` verified against `embedded.md` lines 309, 531–587, and 678–686.
  - **State sync notifications (`#step 5`, `quiz 2`):** One-way notifications omitting `id` (`ec.line_items.change`, `ec.buyer.change`, `ec.messages.change`, `ec.totals.change`), full `checkout` payloads (no diffs), and mandatory ordering (`ec.totals.change` sent after domain-specific notification) verified against `embedded-protocol.md` §§Message Types & State Change and `embedded.md` line 857–860.
  - **Delegated requests & unsolicited payment protection (`#step 6`, `quiz 3`):** Request methods with `id` (`ec.payment.instruments_change_request`, `ec.payment.credential_request`, `ec.auth`, `ec.window.open_request`), PUT-style replacement of `payment.instruments` (`embedded.md` lines 1028, 1136), mandatory host confirmation UI, and `not_allowed_error` (`recoverable`) on missing user activation verified against `embedded.md` §Payment Extension & §Security & Error Handling.
  - **Lifecycle completion, error layers, CSP/sandbox, and fallback (`#step 7`–`#step 9`, `quiz 4`):** `ec.complete` vs `ec.error` (`security_error`, `invalid_state_error`, frame teardown + `continue_url` handoff) vs JSON-RPC `error` (`-32601` transport-only; no HTTP `429`/`Idempotency-Key` in EP), Business `frame-ancestors <host_origin>`, Host `frame-src` (direct or intermediate host-subdomain iframe), `sandbox="allow-scripts allow-forms allow-same-origin"`, `credentialless`, strict `event.origin` checks, and external `continue_url` fallback when `embedded` or iframe host is absent verified against `embedded-protocol.md`, `embedded.md`, and `overview/index.md` line 1120.
  - Illustrative dropoff progression (`38%` → `24%` → `16%` → `12%`) is consistently labeled `illustrative` in body/panels/recap.
- **Cross-lesson & style:**
  - `<span class="term">` terms (`Embedded Protocol`, `ec.ready`, `delegated credential`, `ec.complete`) have zero duplicates across Lessons 1–11.
  - `summary` (102 chars ≤ 110), `short` labels (`[10, 11, 10, 8, 10, 10, 11, 8, 8, 5]` ≤ 13), word counts (`60`–`95`), zero em dashes, typographic apostrophes in prose, shared cast icons/tones, and `next` callout pointing to `Stateless Handoffs: continue_url & Permalinks` match `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `[1, 3, 0, 2]`, balanced option lengths `[94–97, 101–125, 107–123, 108–126]`), accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/embedded-protocol (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected all 10 desktop PNGs (`1`–`10` + re-shot `6`) and mobile dark PNG (`6.dark`, `--size 390x844`), then deleted all generated `shots/ucp--*.png`.
