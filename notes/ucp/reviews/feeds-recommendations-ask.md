# Review: `ucp/feeds-recommendations-ask` — Catalog Feeds, Recommendations & Ask (Draft)

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`main@6ebfda2aa3675c38a11c048cac85185eab9fbc3f`, plus `v2026-08-25` 404 boundary check)
- **Primary sources checked:**
  - `6ebfda2`: `docs/specification/common/feed/index.md` (§Discovery, §Feed List, §Feed, §Manifest, §File, §Partial Fetch, §Malformed Records, §Etiquette, §Retention, §Formats, §Access and Provenance, §Supplemental Feeds)
  - `6ebfda2`: `docs/specification/shopping/catalog/feed.md` (§Discovery, §Records, §Supplemental Feeds)
  - `6ebfda2`: `docs/specification/shopping/extensions/recommendations.md` (§Overview, §Discovery, §Relations, §Rules, §Exclusion)
  - `6ebfda2`: `docs/specification/common/ask/index.md`, `docs/specification/common/ask/rest.md`, `docs/specification/common/ask/mcp.md`, `docs/specification/shopping/ask/index.md`
  - `6ebfda2`: `source/schemas/common/{feed,ask}.json`, `source/schemas/shopping/{catalog_feed,catalog_recommendations}.json`
  - `v2026-08-25`: Verified HTTP `404` on `source/schemas/{common/feed,common/ask,shopping/catalog_feed,shopping/catalog_recommendations}.json`
  - `content/ucp/facts/ucp-v2026-08-25.json`

## Findings & Fixes

1. **Clarified reverse-domain `format` profile shorthand (`#step 3`, line 182):**
   - *Before → After:* `'for gzipped JSONL (<code>*.catalog.jsonl</code>) or nested Parquet (<code>*.catalog.parquet</code>)'` → `'for gzipped JSONL (<code>...catalog.jsonl</code>) or nested Parquet (<code>...catalog.parquet</code>)'`. Replaces glob-like `*.` prefix notation (which could suggest a file-extension pattern) with `...` truncation of `dev.ucp.shopping.catalog.jsonl` / `dev.ucp.shopping.catalog.parquet` (matching `+ ...catalog.recommendations` in `#step 1`), while avoiding false-positive unknown-name triggers in `npm run facts -- ucp` (since `facts/dump-facts.mjs` records capability/service IDs rather than feed `format` identifiers).

## Verified Without Changes

- **Draft boundary & badging:**
  - Title (`Catalog Feeds, Recommendations & Ask (Draft)`), `summary` (`... (main@6ebfda2).`), `#step 1` prose/callout/tag/panel, `#step 3` zone/panel, `#step 8` panel, `#step 9` prose/panel, and `#step 10` title/takeaway/tag/panel consistently badge these capabilities as **`Draft (main@6ebfda2)`** outside frozen `v2026-08-25`.
- **Protocol facts:**
  - **Bulk Feeds (`#step 3`–`#step 5`, `quiz 1`, `quiz 2`):** `dev.ucp.common.feed` (`config.endpoint` accessed via HTTPS `GET` with `UCP-Agent`) + `dev.ucp.shopping.catalog.feed` (`extends: "dev.ucp.common.feed"`), separation of control-plane feed list and immutable snapshot manifests (`generated_at`, retention `expires_at`, sharded `files[]` with RFC 9530 `Content-Digest` over raw bytes), per-`context` snapshot replacement, supplemental `extends` patching by Product `id` and identified `variants[]` merge without adding/deleting base items, partial-fetch preservation of prior copy, malformed row tolerance, and polling etiquette (`interval`, `ETag`, `Retry-After`) verified against `common/feed/index.md` and `shopping/catalog/feed.md`.
  - **Recommendations (`#step 6`, `quiz 3`):** `dev.ucp.shopping.catalog.recommendations` extending `dev.ucp.shopping.catalog.search` (`config.relations` supporting `similar`, `complementary`, `substitute`, plus `references: [{ id }]`), whole-product exclusion for variant anchors under `complementary` vs variant-only exclusion under `similar`/`substitute`, and `ambiguous_reference` info message on multi-match `substitute` SKU verified against `recommendations.md` Rules 5–6 & §Exclusion.
  - **Ask (`#step 7`–`#step 9`, `quiz 4`):** `dev.ucp.common.ask` (`POST /ask`, `ask_business`), grounding `ids[]`, `context`, required `answer.plain`, opaque `conversation.id` (context not authority, sent with `Idempotency-Key`), `links[]`, strictly read-only contract (`operation_not_performed`), `dev.ucp.common.ask:read` scope separation, `disclosure` warnings, and untrusted cross-boundary text handling verified against `common/ask/index.md`, `common/ask/rest.md`, `common/ask/mcp.md`, and `shopping/ask/index.md`.
- **`checks.ignore` justification (`feeds-recommendations-ask.js` lines 20–23):**
  - `ignore: ['long-text@step 6', 'long-text@step 10']` is deliberate and valid: the normative capability ID `dev.ucp.shopping.catalog.recommendations` is 40 characters (> `content-checks.mjs`'s 36-char token limit) and cannot be abbreviated without losing wire precision.
- **Cross-lesson & style:**
  - `<span class="term">` definitions (`feed manifest`, `snapshot semantics`, `anchored recommendation`, `Ask capability`) have zero duplicates across Lessons 1–15.
  - `summary` (101 chars ≤ 110), `short` labels (`[11, 12, 10, 9, 13, 11, 13, 7, 10, 5]` ≤ 13), word counts (`56`–`81`), zero em dashes, typographic apostrophes in prose, shared cast icons/tones, and `next` callout pointing to `Shopping Carts & Cart-to-Checkout Conversion` match `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `[2, 0, 3, 1]`, balanced option lengths `[108–109, 82–95, 114–128, 99–116]`), accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/feeds-recommendations-ask (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected all 10 desktop PNGs (`1`–`10`), mobile dark PNG (`5.dark`, `--size 390x844`), and re-shot PNG (`3`): crisp layout, zero clipping or link overlaps; deleted all generated `shots/ucp--*.png`.
