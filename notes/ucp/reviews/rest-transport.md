# Review: `ucp/rest-transport` — REST Binding: Semantics, Headers & Idempotency

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/overview/index.md` (§Transport Layer — REST Transport, §Negotiation Protocol — Error Handling & Error Codes, §Transport Bindings)
  - `docs/specification/shopping/checkout/rest.md` (§Protocol Fundamentals, §Operations, §HTTP Headers, §Protocol Mechanics, §Message Signing, §Security Considerations)
  - `docs/specification/signatures.md` (§REST Binding, §Replay Protection, §When Signatures Apply, §Error Handling)
  - `source/services/shopping/rest.openapi.json` (11 paths, `components.parameters`, `components.headers`, `components.schemas`)
  - `source/schemas/ucp.json` (`$defs.base.properties.status`)
  - `content/ucp/facts/ucp-v2026-08-25.json` & `notes/ucp/lab.md` (§3 REST & MCP Equivalence + Idempotency)

## Findings & Fixes

No code or content edits were needed for `content/ucp/lessons/rest-transport.js`. All factual claims, header contracts, status/error codes, arithmetic, diagram geometry, and quiz questions checked out against primary `v2026-08-25` specs.

## Verified Without Changes

- **Protocol facts & arithmetic:**
  - **Discovery, TLS, JSON (`#step 1`):** `services["dev.ucp.shopping"]` (`transport: "rest"`, relative `endpoint`), HTTPS with minimum TLS 1.3 over HTTP/1.1+, `application/json` per RFC 8259 verified against `rest.md` §§Discovery–Transport Security and `overview/index.md` §REST Transport.
  - **OpenAPI routes (`#step 2`):** All 11 paths in `rest.openapi.json` match (`/checkout-sessions` `POST` → `201`, `/checkout-sessions/{id}` `GET|PUT` → `200`, `/checkout-sessions/{id}/complete` & `/cancel` `POST` → `200`, `/carts`, `/carts/{id}`, `/carts/{id}/cancel`, `GET /orders/{id}`, and `POST /catalog/search`, `/catalog/lookup`, `/catalog/product`).
  - **Idempotency & retry contract (`#step 3`–`#step 5`, `#step 9`, `quiz 1`, `quiz 2`, `quiz 4`):** `Idempotency-Key` (≥ 128-bit UUID, required in `rest.openapi.json` on the 7 state-changing cart/checkout writes and omitted on `GET` and `/catalog/*`), `Request-Id` (UUID required on every operation in `rest.openapi.json`), ≥ 24h server storage (48h recommended), raw body SHA-256 matching (consistent with RFC 9530 `Content-Digest`), `409 Conflict` on reused key + changed body (`$65 + $18 = $83`), and fail-closed `503` on idempotency store failure verified against `signatures.md` §Replay Protection and `rest.md` §Specific Header Requirements.
  - **Normative headers & optional auth (`#step 6`):** `UCP-Agent` (`profile="..."` RFC 8941 Dictionary), optional per-route auth (`open`, `mTLS`, `X-API-Key`, `Authorization: Bearer`, RFC 9421 `Signature-Input` + `Signature` + RFC 9530 `Content-Digest`) verified against `rest.openapi.json` and `rest.md` §Authentication.
  - **Two-layer outcomes & HTTP errors (`#step 7`–`#step 8`, `quiz 3`):** `ucp.status` (`"success"` default in `ucp.json#/$defs/base`, `"error"` on HTTP `200` for `capabilities_incompatible` or `item_unavailable`, plus warning `messages[]` like `quantity_adjusted`), and pre-handler HTTP errors (`400 invalid_profile_url`/`digest_mismatch`, `401` + `WWW-Authenticate` `signature_invalid`/`key_not_found`, `403`, `409`, `422 profile_malformed`/`version_unsupported`, `424 profile_unreachable`, `429`/`503` + `Retry-After`) verified against `overview/index.md` §Error Codes & §Transport Bindings.
- **Cross-lesson & style:**
  - `<span class="term">` terms (`Idempotency-Key`, `Request-Id`, `idempotency conflict`, `ucp.status`) have zero duplicates across Lessons 1–11 (Modules 01–03). Note: `ucp.status` was previewed earlier in Module 02 (`capability-negotiation`, `versioning-snapshots`) before its formal glossary definition here in `#step 7`.
  - `summary` (105 chars ≤ 110), `short` labels (`[8, 6, 8, 9, 12, 7, 10, 11, 10, 5]` ≤ 13), word counts (`59`–`100`), zero em dashes, typographic apostrophes in prose, shared cast icons/tones (`Compass` `globe`/`blue`, `Hearth & Roam` `cart`/`orange`), and `next` callout pointing to `AI-Native Transports: MCP & A2A Bindings` match `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `[1, 2, 0, 3]`, balanced option lengths `[77–84, 75–80, 82–108, 81–101]`), accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/rest-transport (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected all 10 desktop PNGs (`1`–`10`) and mobile dark PNG (`4.dark`, `--size 390x844`): crisp layout, zero text clipping or link overlaps; deleted all generated `shots/ucp--*.png`.
