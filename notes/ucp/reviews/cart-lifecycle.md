# Review: `ucp/cart-lifecycle` — Shopping Carts & Cart-to-Checkout Conversion

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/shopping/cart/index.md` (§Overview, §Cart vs Checkout, §Cart-to-Checkout Conversion, §Quantity and sale basis, §Operations, §Actions)
  - `docs/specification/shopping/cart/rest.md`, `docs/specification/shopping/cart/mcp.md`, `docs/specification/shopping/cart/embedded.md`
  - `docs/specification/overview/index.md` (§Actions)
  - `source/schemas/shopping/cart.json`, `source/schemas/shopping/checkout.json`, `source/schemas/shopping/types/{line_item,item}.json`
  - `source/services/shopping/rest.openapi.json` (`/carts`, `/carts/{id}`, `/carts/{id}/cancel`), `source/services/shopping/mcp.openrpc.json` (`create_cart`, `get_cart`, `update_cart`, `cancel_cart`)
  - `content/ucp/facts/ucp-v2026-08-25.json`

## Findings & Fixes

1. **Exact nested field path for cart item sale basis (`#step 4`, line 251):**
   - *Before → After:* `'with <code>quantity_unit</code> (<code>KGM</code>, <code>scale: 3</code>)'` → `'with <code>item.quantity_unit</code> (<code>KGM</code>, <code>scale: 3</code>)'`, matching `line_items[].item.quantity_unit` in `source/schemas/shopping/types/item.json` and `cart/index.md` §Quantity and sale basis.
2. **Code-tag consistency & straight quote cleanup in callouts (`#step 3`–`#step 7`):**
   - Wrapped `not_found`, `create_cart`, `ucp.status: "error"`, `id`, `actions{}`, `PUT /carts/{id}`, `cart`, `continue_url`, and `cart_hr_42` in `<code>` tags in `#step 3`, `#step 4`, `#step 5`, `#step 6`, and `#step 7` callouts (which also removed the lone straight double-quote outside `<code>` in `#step 3`'s callout).

## Verified Without Changes

- **Protocol facts & arithmetic:**
  - **Cart vs Checkout (`#step 1`–`#step 3`):** Checkout default 6-hour `expires_at` TTL (`checkout.json`), binary cart existence (`exists` vs `not_found`, `create_cart` returning `ucp.status: "error"` without `id` if all items OOS), REST routes (`POST /carts` → `201`, `GET /carts/{id}` → `200`, `PUT /carts/{id}` → `200`, `POST /carts/{id}/cancel` → `200`), and MCP tools (`create_cart`, `get_cart`, `update_cart`, `cancel_cart`) verified against `cart/index.md`, `cart/rest.md`, `rest.openapi.json`, and `mcp.openrpc.json`.
  - **Schema, Actions & Extensions (`#step 4`, `quiz 3`):** `line_items[]` (`Kettle 6500c + Beans 250 * 10^-3 * 7200 = 1800c + Filters 1200c = 9500c` verified with `node -e`), estimated `totals[]`, response-only `actions{}` gating only its own effect without blocking cart edits (since Cart has no status lifecycle), and multi-parent extensions (`dev.ucp.shopping.discount`, `dev.ucp.common.loyalty`, `dev.ucp.shopping.buyer_consent`) verified against `cart.json`, `cart/index.md` §Actions, `overview/index.md` §Actions, and `ucp-v2026-08-25.json`.
  - **Full replacement & cancel idempotency (`#step 5`, `quiz 1`):** `PUT /carts/{id}` (`update_cart`) full state replacement, MCP `id` at top-level and omitted inside `cart`, `Idempotency-Key` (`409` on body mismatch, required on `POST /carts/{id}/cancel` and in MCP `meta["idempotency-key"]` on `cancel_cart`), and returning final cart snapshot on cancel before subsequent reads return `not_found` verified against `cart/mcp.md`, `cart/rest.md`, `rest.openapi.json`, and `mcp.openrpc.json`.
  - **ECaP (`#step 6`, `quiz 3`):** `transport: "embedded"` + `config.delegate`, `continue_url` query params (`ep_version`, `ep_cart_delegate`), JSON-RPC 2.0 `ep.cart.ready`, `ep.cart.start`, full-cart `ep.cart.{line_items,buyer,messages}.change` notifications, and `ep.cart.complete` transition to checkout verified against `cart/embedded.md`.
  - **Conversion & drift (`#step 7`–`#step 9`, `quiz 2`, `quiz 4`):** `cart_id` conversion initializing Checkout from cart contents while ignoring overlapping payload fields (`line_items: []`), idempotent reuse while `chk_88` stays incomplete, cart sync during active checkout and clearing post-completion, re-pricing arithmetic (`6500 + (7600 * 250 * 10^-3) + 1200 = 6500 + 1900 + 1200 = 9600` cents verified with `node -e`), anchored `recoverable` messages at `$.line_items[1]` and `$.line_items[2]` (`0` lost), and direct 1-SKU Checkout skipping `/carts` verified against `cart/index.md` and `cart.json`.
- **Cross-lesson & style:**
  - `<span class="term">` terms (`cart session`, `cart-to-checkout conversion`) have zero duplicates across Lessons 1–15.
  - `summary` (101 chars ≤ 110), `short` labels (`[10, 9, 9, 11, 12, 7, 10, 11, 8, 5]` ≤ 13), word counts (`50`–`77`), zero em dashes, typographic apostrophes in prose, shared cast icons/tones, and `next` callout pointing to `The Checkout State Machine & Error Severities` match `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `[1, 2, 0, 3]`, balanced option lengths `[94–100, 94–102, 100–124, 98–117]`), accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/cart-lifecycle (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected all 10 desktop PNGs (`1`–`10`), mobile dark PNG (`7.dark`, `--size 390x844`), and re-shot PNGs (`3`, `4`): clean layout, crisp routing, zero overlaps; deleted all generated `shots/ucp--*.png`.
