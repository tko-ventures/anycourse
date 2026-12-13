# Review: `ucp/why-ucp` — Why UCP Exists: Solving N×M Agentic Commerce

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/documentation/core-concepts.md` (roles: Platform, Business, Credential Provider, Payment Service Provider; Merchant of Record; capabilities & extensions; transports)
  - `docs/specification/overview/index.md` (§Intersection Algorithm, §Security and Trust Model, §Credential Flow & PCI Scope, §Transports)
  - `source/services/shopping/rest.openapi.json` (`"openapi": "3.1.0"`), `docs/specification/embedded-protocol.md`
  - `content/ucp/subject.js`, `notes/ucp/plan.md`

## Findings & Fixes

1. **Terminology consistency (`#step 9`):**
   - *Before → After:* `step9Scene` panel line `'! Unshared caps are rejected'` → `'! Unshared caps are excluded'` and `changes` entry `'+ Unshared extension probe rejected cleanly'` → `'+ Unshared extension excluded cleanly'`.
   - *Evidence:* `core-concepts.md` (§Extensions, §Capability Intersection) and `overview/index.md` (§Intersection Algorithm, §Response Capability Selection) specify that capabilities/extensions absent from the intersection are **excluded** (pruned/stay inactive) rather than whole-request rejected unless the operation's root capability itself has an empty intersection (`capabilities_incompatible`). Aligns diagram panel and `changes` with `#step 9` body ("excludes it instead of guessing") and Quiz Q2.
2. **Diagram arrow typography (`#step 8`, `#step 10`):**
   - *Before → After:* Link label `'one-way token ->'` → `'one-way token →'` per `docs/AUTHORING.md`.

## Verified Without Changes

- **Arithmetic & metrics:** `5` scrapers with `3` failures → `2/5 = 40%` (`#step 2`, marked illustrative "In this example"); `3 × 5 = 15` adapters and `5 × 5 = 25` adapters, `3` of `15` drifted → `12/15 = 80%` (`#step 3`, matches 3 red fail links of 15 in diagram); `links` drops `15 → 1` (`#step 4`). Recomputed via `node -e`.
- **Protocol facts:** `v2026-08-25`, `/.well-known/ucp`, capabilities (`dev.ucp.shopping.catalog.search`, `dev.ucp.shopping.checkout`, `dev.ucp.shopping.fulfillment`, `dev.ucp.shopping.discount`), 4 transports (`REST OpenAPI 3.1.0`, `MCP OpenRPC`, `A2A Agent Card`, `Embedded JSON-RPC`), 4-actor trust separation, unidirectional credential flow (`Platform → Business`, never echoed), `requires_escalation` + `continue_url`, and Merchant of Record / bilateral PSP contract retention all verified against primary `v2026-08-25` docs.
- **Cross-lesson & style:** First-use `<span class="term">` definitions (`Platform`, `Business`, `profile`, `capabilities`, `Credential Provider`, `Payment Service Provider`, `Merchant of Record`) have zero duplicates; `summary` (107 chars ≤ 110) and `short` labels (≤ 10 chars ≤ 13) pass; zero em dashes; typographic apostrophes/quotes used throughout; `next` callout matches `Reverse-Domain Namespaces & Authority Binding` in `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `0, 1, 2, 3`), balanced option lengths, accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/why-ucp (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected desktop PNGs (`1`–`10`) and mobile dark PNG (`3.dark`, `390x844`), then deleted generated `shots/ucp--*.png`.
