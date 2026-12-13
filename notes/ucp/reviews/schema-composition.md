# Review: `ucp/schema-composition` — Dynamic Schema Composition & Extensions

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`) and `Universal-Commerce-Protocol/ucp-schema` (`main`)
- **Primary sources checked:**
  - `docs/specification/overview/index.md` (§Schema Composition, §Extension Schema Pattern, §Schema Resolution Convention, §Resolution Flow)
  - `docs/documentation/schema-authoring.md` (§Extensibility and Forward Compatibility: Open Enumerations, Variants `oneOf`, Open Objects `additionalProperties`)
  - `Universal-Commerce-Protocol/ucp-schema` `README.md` & `FAQ.md` (`ucp_request`/`ucp_response`, `--strict true`, `allOf` branch semantics)
  - `source/schemas/shopping/{checkout,discount,buyer_consent}.json`, `source/schemas/common/types/token_credential.json`

## Findings & Fixes

1. **Cross-lesson extension-parent consistency (`#step 5`):**
   - *Before → After:* `#step 5` showed Compass negotiating `dev.ucp.shopping.checkout`, `dev.ucp.shopping.discount`, and `com.hearthandroam.giftwrap` (without `dev.ucp.shopping.fulfillment`). Because `com.hearthandroam.giftwrap` extends `dev.ucp.shopping.fulfillment` across Lessons 4 and 6, omitting `fulfillment` would make `giftwrap` an orphaned extension. Updated `#step 5` body, `subPanel` (`Negotiated session (3 of 7)`), and `srvPanel` (`1 + N validation pipeline`) to use `dev.ucp.shopping.fulfillment` alongside `checkout` and `discount` (`1 + 6 = 7` total layers, `3` active layers run, `4` skipped).

## Verified Without Changes

- **Protocol facts & arithmetic:**
  - `checkout.json` core required fields (`ucp`, `id`, `line_items`, `status`, `currency`, `totals`, `links`) and `"additionalProperties": true` verified against `source/schemas/shopping/checkout.json`.
  - Combinatorial math (`2^6 = 64`, `2^10 = 1024`, `1 + 6 = 7`, `7 - 3 = 4`, illustrative `240 + 80 = 320 B`, `320 - 240 = 80 B`, `80 - 80 = 0 B`) recomputed via `node -e`.
  - Multi-parent `$defs` resolution (`discount.json#/$defs/dev.ucp.shopping.cart` vs `dev.ucp.shopping.checkout` adding `complete: "omit"` on `discounts`) verified against `source/schemas/shopping/discount.json`.
  - Directional annotations (`status`, `totals`, `links` → `ucp_request: "omit"`; `line_items` → `create`/`update`: `"required"`, `complete`: `"omit"`; `payment` → `complete`: `"required"`; `discounts` → `complete`: `"omit"`; `token_credential.json` `token` → `ucp_response: "omit"`; `buyer_consent.json` `description` → `ucp_request: "omit"`, `ucp_response: "required"`) verified against `v2026-08-25` schemas.
  - Draft 2020-12 `allOf` behavior (`additionalProperties: false` / `ucp-schema --strict true` breaking sibling branches, and `allOf` intersecting closed `enum`/`oneOf` blocks) verified against `schema-authoring.md` and `ucp-schema` `README.md`.
- **Cross-lesson & style:** `<span class="term">` terms (`allOf composition`, `ucp_request`, `ucp_response`) have zero duplicates across Lessons 1–5; `summary` (100 chars ≤ 110) and `short` labels (≤ 13 chars) pass; zero em dashes; typographic apostrophes used throughout; `next` callout matches `Release Snapshots, Versioning & requires` in `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `1, 2, 0, 3`), balanced option lengths, accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/schema-composition (11 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected desktop PNGs (`1`–`11` + re-shot `5`) and mobile dark PNG (`5.dark`, `390x844`), then deleted generated `shots/ucp--*.png`.
