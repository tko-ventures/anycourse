# Review: `ucp/purchase-options-returns`

- **Reviewed against:**
  - Draft commit `Universal-Commerce-Protocol/ucp@6ebfda2aa3675c38a11c048cac85185eab9fbc3f` (`docs/specification/shopping/extensions/purchase-options.md`, `docs/specification/shopping/extensions/return-policy.md`, `source/schemas/shopping/purchase_options.json`, `source/schemas/shopping/types/purchase_option.json`, `source/schemas/shopping/types/subscription_schedule.json`, `source/schemas/shopping/policy_return.json`).
  - Release baseline `v2026-08-25` (`source/schemas/common/types/policy.json`, `docs/specification/overview/index.md#policies`) confirming `v2026-08-25` already defines core `policies[]` and reserves the `dev.ucp.shopping.policy.return` string while both extensions (`purchase_options` and structured `policy_return`) are Draft (`main@6ebfda2`) additions.
- **Automated checks:**
  - `npm run validate -- ucp` → 0 errors, 0 warnings (`10 steps`, `short` ≤ 13 chars, `summary` 102 chars ≤ 110).
  - `npm run facts -- ucp` → 0 unknown names.
  - `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- **Arithmetic & Metrics:**
  - Verified `round(1800 * 0.85) = 1530`, `6500 + 1530 = 8030` (Quiz Q2), `6500 * 1500 / 10000 = 975`, `975 + 500 = 1475` max mail fee via `node -e`.
  - Verified default-first rule (one-time option without `schedules` first when offered), `purchase_option_changed` / `purchase_option_unavailable` drift handling, retained off-session instrument requirement under Split Payments, `not_accepted` forbidding `methods`/`supported_resolutions`/`fees`, `applies_to` override non-inheritance, and Order snapshot + `expires_at` deadline resolution.
- **Edits made:**
  - `#7` (`body`, `callout`, `feePanel`, `kettleToC` link) & Quiz Q3: Clarified that an untyped `amount: 0` entry must be scoped via `methods: ["in_store"]` to override a channel-agnostic typed fee (like global 15% `restocking`), per `return-policy.md` ("among entries that both list the channel or both do not, an entry with a `type` takes precedence over one without; an entry that lists the channel takes precedence over one that does not"). Updated `kettleToC` link label `'975c / 0c'` → `'max 1475c / 0c'` (`975` restocking + `500` mail shipping) so the diagram reflects both `by_mail` fees accurately.
- **Cross-lesson & Quiz checks:**
  - Draft badging (`(Draft)` in title, `Draft (main@6ebfda2)` in summary, Steps 1, 3, 4, 6, 7, 9, 10, and Quiz Q4) clearly separates draft schemas from `v2026-08-25` core `policies[]`.
  - `<span class="term">` definitions (`purchase option`, `subscription schedule`, `return policy`) are unique across Lessons 1–20.
  - Zero em dashes; typographic apostrophes/quotes in prose; `next` callout matches `content/ucp/subject.js` (`Orders, Signed Webhooks & Adjustments`).
  - 4 scenario-grounded quiz questions; answer positions varied (`2, 0, 3, 1`); balanced options; accurate `why`.
- **Visual inspection:** Inspected desktop PNGs (`3, 4, 7, 8, 9`) and mobile dark (`7 --dark --size 390x844`). Clean zone boxes, updated `max 1475c / 0c` label fits cleanly without overlap. All `shots/ucp--*.png` deleted after verification.
