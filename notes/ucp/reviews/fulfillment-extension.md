# Review: `ucp/fulfillment-extension`

- **Reviewed against:** `Universal-Commerce-Protocol/ucp` release tag `v2026-08-25` (`docs/specification/shopping/extensions/fulfillment.md`, `source/schemas/shopping/fulfillment.json`, `source/schemas/shopping/types/fulfillment_method.json`, `fulfillment_group.json`, `fulfillment_option.json`, `fulfillment_destination.json`, `business_fulfillment_config.json`, `platform_fulfillment_config.json`).
- **Automated checks:**
  - `npm run validate -- ucp` → 0 errors, 0 warnings (`11 steps`, `short` ≤ 13 chars, `summary` 107 chars ≤ 110).
  - `npm run facts -- ucp` → 0 unknown names.
  - `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`; `checks: { ignore: ['long-text@step 5'] }` added deliberately for the 40-char RFC 9535 JSONPath token `$.fulfillment.methods[0].destinations[0]`, which wraps cleanly in `<code>`).
- **Arithmetic & Metrics:**
  - Verified `1400 + 500 = 1900` cents (Step 8) and `700 + 0 + 500 = 1200` cents (Steps 9–11) via `node -e`.
  - Verified digital items omit `fulfillment`, `pickup` marks `destinations[]` as `ucp_request: "omit"` (requiring `selected_destination_id`), failed destinations leave prior state untouched with `recoverable` `address_undeliverable`, `supports_multi_group` defaults to `false`, and `method_combinations` vs `multi_destination` config roles.
- **Edits made:**
  - `#3` (`extPanel`): Fixed `'+ multi_destination: ["shipping"]'` → `'+ multi_dest: [{method:"shipping"}]'` because `business_fulfillment_config.json` defines `multi_destination` as an array of `{ method: string }` objects, not a string array.
  - `#5` (`body` & `errPanel`): Qualified `methods[0].destinations[0]` to the root-relative RFC 9535 JSONPath `$.fulfillment.methods[0].destinations[0]` (and `! path: $.fulfillment.methods[0]...` in `errPanel`), matching `fulfillment.md` / `checkout/index.md`.
  - `#10` (`fallback` box): Fixed `sub: 'or EP address_change_request'` → `'or EP fulfillment.address_change'` (the exact delegation name in `fulfillment.json` `embedded.delegations`; the RPC method itself is `ec.fulfillment.address_change_request`, never bare `address_change_request`).
- **Cross-lesson & Quiz checks:**
  - `<span class="term">` definitions (`BOPIS`, `fulfillment method`, `fulfillment group`, `fulfillment option`) are unique across Lessons 1–20; `BOPIS` only appeared earlier inside Lesson 16's `next` callout.
  - Zero em dashes; typographic apostrophes/quotes in prose; `next` callout matches `content/ucp/subject.js` (`Discounts, Loyalty & Buyer Consent`).
  - 4 scenario-grounded quiz questions; answer positions varied (`1, 3, 0, 2`); balanced distractor lengths; accurate `why`.
- **Visual inspection:** Inspected desktop PNGs (`3, 4, 5, 6, 7, 8, 9, 10`) and mobile dark (`9 --dark --size 390x844`). Clean zone containment and multi-link routing (`toM1`, `toM2`, `toM3`). All `shots/ucp--*.png` deleted after verification.
