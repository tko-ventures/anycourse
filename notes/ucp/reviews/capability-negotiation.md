# Review: `ucp/capability-negotiation` — Capability Intersection & Orphan Pruning

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/overview/index.md` (§Capabilities, §Extensions, §The `ucp` Protocol Namespace → §`map_order`, §Intersection Algorithm, §Error Handling, §Response Capability Selection)
  - `source/schemas/ucp.json` (`$defs.map_order`, `$defs.members`, `$defs.base`, `$defs.response_checkout_schema`), `source/schemas/capability.json` (`extends` `oneOf` string / non-empty array)
  - `source/schemas/shopping/{discount,fulfillment}.json`, `source/schemas/common/{loyalty,payment_ap2_mandate}.json`
  - `content/ucp/lab/run-experiments.mjs` & `notes/ucp/lab.md` (§2 Capability Intersection & Orphan Pruning)

## Findings & Fixes

1. **`map_order` data shape precision (`#step 8`, `#step 10`, `long-text`):**
   - *Before → After:* `#step 8` and `#step 10` described `map_order` as "an array of keys whose sequence survives RFC 8785 signing" (and exceeded 25 words in `#step 8`). Updated `#step 8` to two sentences under 25 words ("...adds `map_order` inside `ucp`. Each entry maps a target field name to an array of keys that survives RFC 8785 signing.") and `#step 10` ("maps each target field to an ordered key array that survives RFC 8785 signing").
   - *Evidence:* `source/schemas/ucp.json#/$defs/map_order` (`"type": "object"`, `"additionalProperties": { "type": "array", "items": { "type": "string" } }`) and `overview/index.md` §`map_order` (`"map_order": { "payment_handlers": [...] }`).
2. **Root vs extension precision & link label (`#step 2`, `#step 5`, `#step 7`):**
   - *Before → After:* `#step 2` `driftPanel` labeled all 3 unshared capabilities (`checkout`, `loyalty`, `ap2_mandate`) as `# 3 unshared extension blocks` even though `dev.ucp.shopping.checkout` is a root capability; updated to `# 3 unshared capability blocks`. `#step 5` stated `Single-parent dev.ucp.shopping.fulfillment specifies extends: "dev.ucp.shopping.checkout"` and `hToChk` used label `'absent'`; clarified to `"Here, dev.ucp.shopping.fulfillment specifies single-parent extends..."` (since `fulfillment.json` schema also defines catalog `$defs`, while the Business Profile in `overview/index.md` declares `extends: "dev.ucp.shopping.checkout"`) and updated `hToChk` label from `'absent'` to `'unshared'`. `#step 7` clarified `(2 active in response)` for `POST /carts` so `active: 2` aligns unambiguously with the 5 session caps.
3. **Quiz Q4 option length balance & formatting (`quiz 4`):**
   - *Before → After:* `quiz 4` option 3 was 112 chars (vs 72/75/77) and used straight ASCII quotes around status/code names in option 3 and `why`. Tightened option 3 to `'HTTP 200 with <code>ucp.status</code> error, <code>capabilities_incompatible</code>, and optional <code>continue_url</code>'` (84 chars) and wrapped `"error"`, `capabilities_incompatible`, and `unrecoverable` in `<code>` tags in `why`.

## Verified Without Changes

- **Protocol facts & arithmetic:** 4-step capability intersection (name match, exact `YYYY-MM-DD` version intersection choosing highest mutual date, single-parent vs multi-parent orphan pruning, fixed-point repetition), `POST /carts` response filtering (`cart`, `discount`), `map_order` non-allowlist & `ucp_request: "omit"` semantics, and `capabilities_incompatible` (`HTTP 200` / MCP `result`, `ucp.status: "error"`, `capabilities: {}`, `severity: "unrecoverable"`, optional `continue_url`) verified against `overview/index.md` and `run-experiments.mjs`. Arithmetic (`7 - 4 = 3`, `4 - 1 = 3`, `3 - 1 = 2`, `5 - 3 = 2`) verified via `node -e`.
- **Cross-lesson & style:** `<span class="term">` terms (`extension`, `capability intersection`, `orphan pruning`, `map_order`) have zero duplicates across Lessons 1–4; `summary` (100 chars ≤ 110) and `short` labels (≤ 13 chars) pass; zero em dashes; typographic apostrophes used throughout; `next` callout matches `Dynamic Schema Composition & Extensions` in `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `1, 2, 0, 3`), balanced option lengths, accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/capability-negotiation (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected desktop PNGs (`1`–`10` + re-shots `2,5,7,8,10`) and mobile dark PNG (`9.dark`, `390x844`), then deleted generated `shots/ucp--*.png`.
