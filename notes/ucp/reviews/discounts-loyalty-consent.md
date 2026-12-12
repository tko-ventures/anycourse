# Review: `ucp/discounts-loyalty-consent`

- **Reviewed against:** `Universal-Commerce-Protocol/ucp` release tag `v2026-08-25` (`docs/specification/shopping/extensions/discount.md`, `docs/specification/common/extensions/loyalty.md`, `docs/specification/shopping/extensions/buyer-consent.md`, `docs/specification/overview/index.md#request-constraints`, `source/schemas/shopping/discount.json`, `source/schemas/common/loyalty.json`, `source/schemas/shopping/buyer_consent.json`).
- **Automated checks:**
  - `npm run validate -- ucp` → 0 errors, 0 warnings (`11 steps`, `short` ≤ 13 chars, `summary` 110 chars ≤ 110).
  - `npm run facts -- ucp` → 0 unknown names.
  - `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- **Arithmetic & Metrics:**
  - Verified `round(8300 * 0.10) = 830`, `650 + 180 = 830`, `8300 - 830 = 7470`, `40 + 30 = 70` RPT, `830 + 500 = 1330`, `7470 - 500 = 6970`, `8300 - 1330 + 700 = 7670` via `node -e`.
  - Verified `discounts.codes[]` replacement semantics, `discounts.applied[]` `ucp_request: "omit"`, `items_discount` vs order-level `discount` signs, `request_constraints` preflight model, `dev.ucp.common.loyalty` `provisional` / masked `display_id` / `earning_forecast` / payment-instrument balance redemption boundary, and `dev.ucp.shopping.buyer_consent` 4 purposes (`analytics`, `preferences`, `marketing`, `sale_or_sharing`), 2 segments (`email`, `sms`), `source: "business" | "platform"`, and `missing_consent_data` warning vs completion block.
- **Edits made:**
  - `#6` (`earnPanel` & `perkBox`): Fixed `+ applied[1]: -500c (eligibility)` → `+ applied[1]: 500c (eligibility)` (and `perkBox` sub `Gold $5 perk -> 500¢ off`) because `discounts.applied[].amount` is positive (`amount.json`), while `totals[]` carries signed negative deductions (`discount.md` & Step 9 callout).
  - `#3` (`callout`): Fixed stray space before `)` and smoothed phrasing (`Rejected promo codes like <code>discount_code_expired</code> or <code>discount_code_combination_disallowed</code> stay...`) to eliminate the 37-char punctuation-joined token flagged by `long-text`.
- **Cross-lesson & Quiz checks:**
  - `<span class="term">` definitions (`discount allocation`, `loyalty extension`, `buyer consent`) are unique across Lessons 1–20.
  - Zero em dashes; typographic apostrophes/quotes in prose; `next` callout matches `content/ucp/subject.js` (`Purchase Options, Subscriptions & Return Policies (Draft)`).
  - 4 scenario-grounded quiz questions; answer positions varied (`1, 3, 0, 2`); balanced options; accurate `why`.
- **Visual inspection:** Inspected desktop PNGs (`3, 4, 5, 6, 8, 9, 10`) and mobile dark (`9 --dark --size 390x844`). Clean zones, readable panels, zero collisions. All `shots/ucp--*.png` deleted after verification.
