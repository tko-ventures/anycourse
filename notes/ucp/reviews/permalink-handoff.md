# Review: `ucp/permalink-handoff` — Stateless Handoffs: continue_url & Permalinks

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/permalink.md` (§Overview, §Discovery, §URL Shape and Route Binding, §Compact Item Path, §Query Processing, §Merge Rules, §Redirect Resolution, §Error Handling, §Security Considerations, §Privacy, §URL Budget)
  - `docs/specification/overview/index.md` (§The `continue_url` Field)
  - `source/services/shopping/permalink.openapi.json` (`GET /`, `GET /{items}`, `303`, `x-ucp-forbidden-status: [301, 308]`)
  - `source/schemas/shopping/permalink.json` (`$defs.endpoint`, `$defs.config`)

## Findings & Fixes

1. **RFC 2119 requirement level on 2,048-octet server acceptance (`#step 9` callout):**
   - *Before → After:* `"A Business must accept at least 2,048 octets..."` → `"A Business should accept at least 2,048 octets..."`, matching `docs/specification/permalink.md` line 748 (`"A Business SHOULD accept absolute permalink URLs of at least 2,048 octets."`).
2. **Quiz 4 option length balance (`quiz[3]`):**
   - *Before → After:* Tightened correct option 2 from 131 chars (`[103, 106, 131, 112]`) to 122 chars (`[103, 106, 122, 112]`) for closer option length balance without altering technical meaning.

## Verified Without Changes

- **Protocol facts & encoding math:**
  - **Discovery (`#step 3`):** `dev.ucp.shopping.permalink`, `permalink.openapi.json`, `config.endpoint` as absolute HTTPS URL without userinfo, query, fragment, whitespace, backslashes, or trailing slash (`permalink.json#/$defs/endpoint`), plus native Universal Links / App Links interception verified against `permalink.md` §Discovery.
  - **Compact item path & base64url (`#step 4`, `quiz 1`):** `item_id_token:quantity`, positive base-10 integer quantities without leading zeros (`[1-9][0-9]*`), direct token grammar `^[A-Za-z0-9._-]+$`, and `~` + unpadded base64url of UTF-8 (forbidding `%2F`) verified against `permalink.md` §Compact Item Path and `permalink.openapi.json`; `node -e` verified `Buffer.from("gid://hr/Var/42", "utf8").toString("base64url") === "Z2lkOi8vaHIvVmFyLzQy"`.
  - **Query fields, `GET /`, no-slash partitioning, and merge precedence (`#step 5`–`#step 6`, `quiz 2`):** Omitted leading `/` on JSON Pointers (`discounts/codes/0=ROAST10`, `buyer/email=...`), `continue_to` matching `^/(?!/)'` with same-origin validation, `GET /` resolution at `/buy?...` or `/buy/?...` (`permalink.openapi.json` line 21), no-slash root check (`buyer` → `/buyer` UCP root vs `color` → non-UCP), duplicate normalized pointer ambiguity rejection, and compact path winning over query `line_items/0/quantity` verified against `permalink.md` §§Query Processing & Merge Rules.
  - **303 redirect & privacy filtering (`#step 7`, `quiz 3`):** `303 See Other` with `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, `301`/`308`/raw JSON forbidden, server-side consumption of `buyer/email`, `attribution/utm_source` rewrite to `utm_source`, pass-through of harmless non-UCP params (`color`, `utm_medium`), and stripping of sensitive tokens (`access_token`) verified against `permalink.md` §Redirect Resolution.
  - **Permalink vs `continue_url` & URL budgets (`#step 8`–`#step 9`, `quiz 4`):** Cold 0-RTT permalink vs server-supplied session-bound `continue_url` (`requires_escalation`, `capabilities_incompatible`, `422 version_unsupported`), unauthenticated GET prefetch/bot exposure, token/key/cookie prohibition, and channel budgets (`512` QR, `1,024` SMS, `2,048` email octets) verified against `permalink.md` §§Security Considerations–URL Budget and `overview/index.md` §The `continue_url` Field.
- **Cross-lesson & style:**
  - `<span class="term">` terms (`permalink`, `compact item path`, `continue_url`) have zero duplicates across Lessons 1–11 (Modules 01–03). Note: `continue_url` was previewed earlier across Lessons 1, 3, 4, 6, 8, 9, and 10 as an optional fallback URL before its formal glossary definition here in `#step 8`.
  - `summary` (104 chars ≤ 110), `short` labels (`[13, 13, 9, 12, 12, 13, 12, 12, 10, 5]` ≤ 13), word counts (`60`–`90`), zero em dashes, typographic apostrophes in prose, and `next` callout pointing to `Catalog Search, Lookup & Sale-Basis Pricing` match `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `[1, 3, 0, 2]`, balanced option lengths `[79–96, 94–105, 96–123, 103–122]`), accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/permalink-handoff (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected all 10 desktop PNGs (`1`–`10`) and mobile dark PNG (`7.dark`, `--size 390x844`): clean layout and spacing, then deleted all generated `shots/ucp--*.png`.
