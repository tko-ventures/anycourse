# Review: `ucp/order-webhooks`

- **Reviewed against:** `Universal-Commerce-Protocol/ucp` release tag `v2026-08-25` (`docs/specification/shopping/order/index.md`, `docs/specification/shopping/order/rest.md`, `docs/specification/signatures.md`, `source/services/shopping/rest.openapi.json`, `source/schemas/shopping/order.json`, `source/schemas/shopping/types/order_line_item.json`, `expectation.json`, `fulfillment_event.json`, `adjustment.json`).
- **Automated checks:**
  - `npm run validate -- ucp` → 0 errors, 0 warnings (`11 steps`, `short` ≤ 13 chars, `summary` 106 chars ≤ 110).
  - `npm run facts -- ucp` → 0 unknown names.
  - `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- **Arithmetic & Metrics:**
  - Verified `6500 + 1800 = 8300`, `7200n * 250n / 1000n = 1800`, `7200n * 240n / 1000n = 1728`, `7200n * 10n / 1000n = 72`, and `72 + 500 = 572` cents refunded via `node -e`.
  - Verified `OrderLineItem` `quantity` (`original`, `total`, `fulfilled`), 4 derived statuses (`removed`, `fulfilled`, `partial`, `processing`), off-increment `240 g` fulfillment validity (`increment` binds checkout only; Business records follow `scale`), `expectations[]` vs append-only `events[]` (`tracking_number` and `tracking_url` required when `type != "processing"`), `adjustments[]` (`status`: `pending | completed | failed`), RFC 9421 webhook headers (`UCP-Agent`, `Content-Digest`, `Signature-Input` without `alg`, `Signature`, `Webhook-Id`, `Webhook-Timestamp`), `ES256` baseline vs `EdDSA`/`ES384`, order ownership check, and full-snapshot pushes + `GET /orders/{id}` fallback.
- **Edits made:**
  - None required; every technical claim, formula, header, enum, diagram geometry, `changes` list, and quiz question passed empirical verification cleanly.
- **Cross-lesson & Quiz checks:**
  - `<span class="term">` definitions (`order capability`, `fulfillment event`, `adjustment`, `signed webhook`) are unique across Lessons 1–20; `signed webhook` only appeared earlier inside Lesson 19's `next` callout.
  - Zero em dashes; typographic apostrophes/quotes in prose; `next` callout matches `content/ucp/subject.js` (`The Payment Trust Triangle & Payment Handlers`).
  - 4 scenario-grounded quiz questions; answer positions varied (`2, 0, 3, 1`); balanced options; accurate `why`.
- **Visual inspection:** Inspected desktop PNGs (`4, 5, 6, 8, 9, 10`) and mobile dark (`8 --dark --size 390x844`). Clean log cell marks (`evt_1`, `evt_2`, `adj_1`, `adj_2`), clean dual bottom panels in Step 9, zero overlaps. All `shots/ucp--*.png` deleted after verification.
