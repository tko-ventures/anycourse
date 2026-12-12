# Review: `ucp/checkout-state-machine`

- **Reviewed against:** `Universal-Commerce-Protocol/ucp` release tag `v2026-08-25` (`docs/specification/shopping/checkout/index.md`, `docs/specification/shopping/checkout/rest.md`, `source/schemas/shopping/checkout.json`, `source/schemas/common/types/message_error.json`, `source/schemas/common/types/message_warning.json`, `source/schemas/common/types/message_info.json`, `source/schemas/shopping/types/order_confirmation.json`).
- **Automated checks:**
  - `npm run validate -- ucp` → 0 errors, 0 warnings (`12 steps`, `short` ≤ 13 chars, `summary` 101 chars ≤ 110).
  - `npm run facts -- ucp` → 0 unknown names.
  - `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- **Arithmetic & Metrics:**
  - Verified `6500 + 1800 = 8300` cents via `node -e`.
  - Verified all 6 status enums (`incomplete`, `requires_escalation`, `ready_for_complete`, `complete_in_progress`, `completed`, `canceled`) and 4 error severity enums (`recoverable`, `requires_buyer_input`, `requires_buyer_review`, `unrecoverable`) against `checkout.json` and `message_error.json`.
  - Verified warning `presentation` (`notice` default vs `disclosure`, pinned near `path`, non-dismissible, `image_url` required, `continue_url` fallback if unhonored), `expires_at` 6-hour default TTL, `HTTP 201` on `POST /checkout-sessions`, `HTTP 200` with `ucp.status: "error"` on `unrecoverable` creation failures, and `complete_in_progress` `PUT`-forbid / bounded-`GET` rules.
- **Edits made:**
  - `#11` (`Trade-offs`) & `#12` (`Recap`): Changed `metrics.order` from `'pending'` to `'none'` (and `clearSettle` sub from `'async PSP · poll'` to `'async PSP · ready'`, plus matching `changes` lines `aborted → none` and `none → ord_91`) because Step 11 shows `status: 'ready_for_complete'`, prior to invoking `POST /complete` (in UCP `v2026-08-25`, async order clearing belongs to `complete_in_progress`, not `ready_for_complete`).
  - `#1` (`initPanel`): Replaced shorthand `links[]: tos, privacy_policy` with exact well-known link type `links: terms_of_service, privacy` per `checkout/index.md#well-known-link-types`.
- **Cross-lesson & Quiz checks:**
  - `<span class="term">` definitions (`checkout session`, `recoverable`, `requires_escalation`, `unrecoverable`) are unique across Lessons 1–20 and introduced on first appearance in this lesson.
  - Zero em dashes; typographic apostrophes/quotes in prose; `next` callout matches `content/ucp/subject.js` (`Fulfillment: Shipping, BOPIS & Multi-Group Delivery`).
  - 5 scenario-grounded quiz questions; answer positions varied (`1, 0, 2, 3, 1`); distractors balanced in length; `why` explanations accurate.
- **Visual inspection:** Inspected desktop PNGs (`1, 3, 4, 5, 7, 8, 10, 11, 12`) and mobile dark (`7 --dark --size 390x844`). Clean spacing, legible dark/light themes, zero node/label overlaps. All `shots/ucp--*.png` deleted after verification.
