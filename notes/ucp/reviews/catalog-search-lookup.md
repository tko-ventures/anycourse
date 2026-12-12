# Review: `ucp/catalog-search-lookup` — Catalog Search, Lookup & Sale-Basis Pricing

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/shopping/catalog/index.md` (§Overview, §Key Concepts, §Relationship to Checkout, §Sale basis and quantity units, §Distinction from unit price, §Shared Entities, §Messages and Error Handling)
  - `docs/specification/shopping/catalog/search.md` (§Search Inputs, §Search Filters, §Pagination, §Transport Bindings)
  - `docs/specification/shopping/catalog/lookup.md` (§Batch Lookup, §Get Product, §Option Selection, §Transport Bindings)
  - `docs/specification/shopping/catalog/rest.md` & `docs/specification/shopping/catalog/mcp.md`
  - `docs/specification/overview/index.md` (§Quantities and units, §Signals, §Attribution)
  - `source/schemas/shopping/catalog_search.json`, `source/schemas/shopping/catalog_lookup.json`, `source/schemas/shopping/types/{product,variant,search_filters,selected_option,availability,input_correlation,unit_price,product_option,option_value,detail_option_value,attribution}.json`, `source/schemas/common/types/{context,signals,pagination,quantity_unit,unit,locality,price_filter}.json`
  - `content/ucp/facts/ucp-v2026-08-25.json` & `notes/ucp/lab.md` (§5 Sale-Basis Quantities)

## Findings & Fixes

No code or content edits were needed for `content/ucp/lessons/catalog-search-lookup.js`. All protocol claims, schemas, REST/MCP bindings, arithmetic, diagram geometry, and quiz questions checked out against primary `v2026-08-25` specs.

## Verified Without Changes

- **Protocol facts & arithmetic:**
  - **Catalog Search (`#step 1`–`#step 3`):** `dev.ucp.shopping.catalog.search` (`POST /catalog/search`, MCP `search_catalog`), AND-combined `filters` (`categories` + `price`), cursor `pagination` (`limit` as requested ceiling rather than guarantee, `cursor`, `has_next_page`), `Product.variants[]` with `selected_option` (`name`, `label`) and `availability` (`available`, `status`), and precision `3 / 12 = 25%` (`5900` stale vs `6500` live) verified against `search.md`, `search_filters.json`, `pagination.json`, and `node -e`.
  - **Batch Lookup & Get Product (`#step 4`, `quiz 1`, `quiz 2`):** `dev.ucp.shopping.catalog.lookup` (`POST /catalog/lookup` / `lookup_catalog` accepting at least 10 unordered `ids[]` with `inputs[].match: "exact" | "featured"` and partial-success `info` messages; `POST /catalog/product` / `get_product` narrowing `selected` via tail-first `preferences` relaxation, setting `available` & `exists` on `detail_option_value`, and returning HTTP `200` with `ucp.status: "error"` and `severity: "unrecoverable"` on missing ID) verified against `lookup.md`, `rest.md`, `input_correlation.json`, and `detail_option_value.json`.
  - **Sale-basis & `unit_price` (`#step 5`–`#step 7`, `quiz 3`):** Bulk beans at `7200` cents/kg (`7200 / 10 = 720` cents per 100 g), naive `100 g` vs `250 g` drift (`250 - 100 = 150 g`, `1800 - 720 = 1080` cents underquote), `quantity_unit` (`unit: "KGM"`, `scale: 3`, advisory `increment: 50`, default `C62`/`scale: 0` when omitted), exact line math `7200 * 250 * 10^-3 = 1800` cents, and pre-packed pouch `unit_price` (`measure: 250 KGM scale 3`, `reference: 1 KGM scale 0` → `(1800 / (250 * 1e-3)) * 1 = 7200` cents/kg with matching unit & currency and Business-authoritative rounding) verified against `catalog/index.md`, `overview/index.md`, `quantity_unit.json`, `unit_price.json`, and `node -e`.
  - **Context, signals, attribution & scale trade-offs (`#step 8`–`#step 9`, `quiz 4`):** Non-binding `context` (`location`, `currency` governing `filters.price`, reverse-domain `eligibility`), `6500 + 1800 = 8300` cents, non-buyer-asserted reverse-domain `signals`, string-encoded `attribution`, and illustrative 100-variant crawl (`60%`, `429`) verified against `context.json`, `signals.json`, `attribution.json`, `price_filter.json`, and `node -e`.
- **Cross-lesson & style:**
  - `<span class="term">` definitions (`variant`, `lookup`, `unit_price`, `context`) have zero duplicate glossary definitions across Lessons 1–15. Note: `schema-composition` used "schema variants" generically and `permalink-handoff` referenced catalog `variant` IDs and `context/...` query paths in Module 03 before their formal catalog glossary definitions here (`#step 2`, `#step 8`).
  - `summary` (103 chars ≤ 110), `short` labels (`[11, 11, 7, 10, 12, 10, 10, 7, 11, 5]` ≤ 13), word counts (`51`–`75`), zero em dashes, typographic apostrophes in prose, shared cast icons/tones (`Compass` `globe`/`blue`, `Hearth & Roam` `cart`/`orange`), and `next` callout pointing to `Store Locations, Operating Hours & Context` match `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `[0, 1, 2, 3]`, balanced option lengths `[103–130, 95–104, 89–112, 97–108]`), accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/catalog-search-lookup (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected all 10 desktop PNGs (`1`–`10`) and mobile dark PNG (`4.dark`, `--size 390x844`): clean node/panel layout and unobstructed link labels; deleted all generated `shots/ucp--*.png`.
