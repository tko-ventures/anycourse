# Review: `ucp/tokenization-archetypes`

- **Reviewed against:** `Universal-Commerce-Protocol/ucp` release tag `v2026-08-25` (`docs/specification/payment/tokenization.md`, `docs/specification/payment/guide.md`, `docs/specification/payment/examples/processor-tokenizer-payment-handler.md`, `docs/specification/payment/examples/platform-tokenizer-payment-handler.md`, `docs/specification/payment/examples/encrypted-credential-payment-handler.md`, `docs/specification/overview/index.md`, `source/handlers/tokenization/openapi.json`, `source/schemas/common/types/binding.json`, `source/schemas/common/types/payment_identity.json`, `source/schemas/common/types/pan_credential.json`, `source/schemas/common/types/network_token_credential.json`, `source/schemas/common/types/token_credential.json`, `source/schemas/common/types/card_credential.json`).
- **Automated checks:**
  - `npm run validate -- ucp` → 0 errors, 0 warnings (`11 steps`, `short` ≤ 12 chars, `summary` 99 chars ≤ 110).
  - `npm run facts -- ucp` → 0 unknown names.
  - `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- **Arithmetic & Protocol Verification:**
  - Verified `$83` = `8300` cents (`83 * 100 = 8300`) via `node -e`.
  - Verified `POST /tokenize` (`credential`, required `binding` `{ type, id }`, `identity` `{ access_token }` when acting on behalf of another participant), polymorphic `binding.type` forward-compatibility rule (`tokenization.md`), 128-bit entropy / 5–30 min TTL guidance, split `pan_credential` (`deprecated: true` on `card_credential.json`) vs `network_token_credential` (`cryptogram` required) vs `token_credential` (`ucp_response: "omit"`), `POST /detokenize` exact `binding` equality + participant/caller authorization, and the three archetypes (Processor Tokenizer, Platform Tokenizer, Encrypted Credential).
- **Edits made:**
  - `#3`: Escaped `Hearth & Roam` → `Hearth &amp; Roam` and explained why `PAN exposures` moves `0 → 1` when calling external `POST /tokenize` (`Calling external /tokenize sends the raw PAN once over TLS (1 PAN exposure) for a single-use, 15-minute token`).
  - `#4`: `(<code>type: "pan"</code>, FPAN plus <code>cvc</code>)` → `(<code>type: "pan"</code>, FPAN and optional <code>cvc</code>)` per `pan_credential.json` (`required: ["type", "number"]`).
  - `#6`: `Hearth & Roam’s <code>business_id</code>` → `Hearth &amp; Roam’s <code>identity</code> (from <code>config.business_id</code>)` to match `openapi.json` (`identity: { access_token }`) and `processor-tokenizer-payment-handler.md`.
  - `#7`: Removed misclassification of `com.google.pay` and `dev.shopify.shop_pay` as Platform Tokenizers (`dev.shopify.shop_pay` and `com.google.pay` appear under encrypted wallet tokens in `overview/index.md`, whereas `platform-tokenizer-payment-handler.md` exposes `POST /detokenize` from a platform wallet CP such as VaultPay). Updated `compass` node `sub` from `dev.shopify.shop_pay style` to `saved wallet · platform_tok`.
- **Cross-lesson & Quiz checks:**
  - `<span class="term">` definitions (`token binding`, `Processor Tokenizer`, `Platform Tokenizer`, `Encrypted Credential`) are unique across Lessons 1–24 and introduced on first appearance.
  - Zero em dashes (`—`); typographic apostrophes/quotes in prose; `next` callout matches `content/ucp/subject.js` (`Payment Authentication (3DS2 / SCA) via Actions`).
  - 4 scenario-grounded quiz questions; answer positions varied (`1, 3, 0, 2`); balanced distractors (`[71,86,69,71]`, `[88,95,90,97]`, `[94,87,85,76]`, `[91,89,99,86]`); accurate `why`.
- **Visual inspection:** Inspected desktop PNGs (`2–11`) and mobile dark (`5 --dark --size 390x844`). Clean layout, cast icons/tones match `notes/ucp/plan.md`, zero node/label overlaps. All `shots/ucp--*.png` deleted after verification.
