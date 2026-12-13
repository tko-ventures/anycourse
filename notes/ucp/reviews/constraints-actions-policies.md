# Review: `ucp/constraints-actions-policies` — Primitives: Constraints, Actions, Policies & Units

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25` and `main@6ebfda2aa3675c38a11c048cac85185eab9fbc3f`)
- **Primary sources checked:**
  - `docs/specification/overview/index.md` (§Quantities and units, §Request Constraints, §Actions, §Policies)
  - `docs/specification/shopping/checkout/index.md` (§Quantity and sale basis, §Actions, §Warning Presentation)
  - `docs/documentation/schema-authoring.md` (§The `request_constraints` Protocol Member, §Extension-Declared Action Types)
  - `source/schemas/ucp.json` (`$defs.members`), `source/schemas/common/types/{request_constraints,constraint_expression,actions,policy,quantity_unit,unit,message_warning}.json`, `source/schemas/shopping/types/{item,line_item}.json`
  - `draft@6ebfda2` `source/schemas/shopping/policy_return.json` (404 in `v2026-08-25`)
  - `content/ucp/lab/run-experiments.mjs` & `notes/ucp/lab.md` (§5 Sale-Basis Quantities)

## Findings & Fixes

1. **Request Constraints wire name (`$requestConstraints` → `request_constraints`):**
   - *Before → After:* `summary`, `goals[1]`, `#step 5` (`title`, `<span class="term">`, `callout`), `#step 10`, `#step 11` (`recap` + `recapPanel`), and `quiz 2` `why` referred to `$requestConstraints`, whereas `v2026-08-25` (`overview/index.md` §Request Constraints, `ucp.json#/$defs/members`, `common/types/request_constraints.json`) contains zero occurrences of `$requestConstraints` and defines the wire member as `request_constraints` inside `ucp` (`ucp.request_constraints`). Replaced `$requestConstraints` throughout the lesson with `request_constraints` / `Request Constraints` (`ucp.request_constraints`), matching the diagram box and panel, and clarified in `#step 5` that `enum`/`const` are Value Constraints nested under `properties`, while `anyOf` card/token rules sit on an instrument-scoped constraint.
2. **Actions wire shape (`actions[]` → `actions{}` / `actions`):**
   - *Before → After:* `summary`, `#step 7` (`short`, `callout`, `emitAct` link label), and `#step 11` wrote `actions[]` even though `source/schemas/common/types/actions.json` defines `actions` as a JSON **object/map** keyed by reverse-domain Action type (`actions{}`), and the step's own diagram already drew `actions{} Map` and `actions["...verify"][0]`. Updated to `actions{}` / `<code>actions</code>` across `summary`, `#step 7`, and `#step 11`.
3. **Release-boundary check on `dev.ucp.shopping.policy.return` (`#step 8`, `quiz 4`):**
   - *Evidence:* Checked `v2026-08-25` primary specs directly: `dev.ucp.shopping.policy.return` **is** a verified `v2026-08-25` well-known `policies[].type` discriminator (`overview/index.md` §Policy types lines 3083–3086, §Presenting policies lines 3208–3235, and `source/schemas/common/types/policy.json` line 503). Only the separate negotiated extension schema `source/schemas/shopping/policy_return.json` (adding structured `eligibility`, `fees`, etc.) was added post-`v2026-08-25` in `draft@6ebfda2` (HTTP 404 in `v2026-08-25`). Because `#step 8` and `quiz 4` use `dev.ucp.shopping.policy.return` strictly as a `policies[].type` string with `description` and `applies_to`, it is valid in `v2026-08-25`; refined `#step 8` wording to `"Well-known policy type dev.ucp.shopping.policy.return..."` so readers clearly see it is a `policies[].type` value rather than a negotiated extension.
4. **Formatting polish (`#step 3` callout):**
   - *Before → After:* Wrapped `unit`, `scale`, `display_text`, and `increment` in `<code>` tags in `#step 3`'s callout for consistency with `#step 3` prose.

## Verified Without Changes

- **Protocol facts & arithmetic:**
  - Float drift (`0.25 * 19.99 = 4.9975`, `4.9975 * 100 = 499.74999999999994` in IEEE-754 binary64, half-up `500` vs truncation `499`, `1¢` delta), sale-basis formula (`7200 * 250 * 10^-3 = 1800` cents exact, `250 % 50 === 0`), wire integer cap (`2^53 - 1 = 9007199254740991`), max `scale = 15` (`10^15 <= 2^53 - 1 < 10^16`), `C62`/`scale: 0` default, and Rec21 X-package ban verified against `overview/index.md` and `node -e`.
  - Policy precedence tuple `(2, 1) > (0, 1)` (`$.line_items[0]` singular query at depth 2 vs root `$` at depth 0, no body merging, independent different types, `messages[]` `presentation: "disclosure"` paired by `code`) verified against `overview/index.md` §Policies & `checkout/index.md` §Warning Presentation.
  - Action `id`, `config` trust boundary, `actions` omission when 0 remain, and `request_constraints` advisory vs authoritative Business evaluation verified against `overview/index.md`.
- **Cross-lesson & style:** `<span class="term">` terms (`sale basis`, `request_constraints`, `Action`, `policy`) have zero duplicates across Lessons 1–7; `summary` (105 chars ≤ 110) and `short` labels (≤ 13 chars) pass; zero em dashes; typographic apostrophes used throughout; `next` callout matches `REST Binding: Semantics, Headers & Idempotency` in `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `1, 3, 0, 2`), balanced option lengths, accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/constraints-actions-policies (11 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected desktop PNGs (`1`–`11` + re-shots `3,5,7,8,10,11`) and mobile dark PNGs (`10.dark`, `7.dark`, `390x844`), then deleted generated `shots/ucp--*.png`.
