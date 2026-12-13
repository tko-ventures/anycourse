# Review: `ucp/profiles-discovery` — Discovery Profiles (`/.well-known/ucp` & `UCP-Agent`)

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/overview/index.md` (§Profile Structure, §Platform Advertisement on Request, §Error Handling, §Hosting, §Fetching)
  - `docs/specification/signatures.md` (§Key Format, §REST Request Verification, §Error Handling)
  - `source/schemas/profile.json`, `source/schemas/ucp.json`, `source/services/shopping/mcp.openrpc.json`, `source/services/shopping/rest.openapi.json`

## Findings & Fixes

1. **RFC 2119 precision on caching validators & illustrative numbers (`#step 8`):**
   - *Before → After:* `#step 8` stated `"Servers must return Cache-Control: public with max-age of at least 60 seconds (never private or no-store), plus an ETag validator."` Updated to `"Servers must return Cache-Control: public with max-age of at least 60 seconds (never private, no-store, or no-cache), and should include an ETag or Last-Modified validator."` Also explicitly marked the warm cache hit example (`98%`, `0` warm discovery RTTs) as illustrative.
   - *Evidence:* `overview/index.md` §Hosting rules 3–4: `Cache-Control: public, max-age >= 60` and forbidding `private`, `no-store`, `no-cache` are **MUST**, whereas `ETag` or `Last-Modified` validators are **SHOULD**.
2. **Tag & DNS-rebinding clarity (`#step 9`):**
   - *Before → After:* `Fetch Guard` tag `'timeout · ≥ 128 KiB'` → `'timeout · cap ≥ 128 KiB'` so `≥ 128 KiB` clearly reads as the minimum body-size limit (`overview/index.md` §Fetching rule 8: "set it no lower than 128 KiB"). Updated `#step 9` prose from `"pass http://169.254.169.254 or stream 100 MB"` to `"pass http://169.254.169.254, point DNS at it, or stream 100 MB"` to bridge cleanly to DNS rebinding and Quiz Q4.
3. **Diagram geometry & fail-link `✕` collisions (`#step 4`, `#step 6`, `#step 9`):**
   - *Before → After:* On `style: 'fail'` links (`#step 4` `call`: `'POST /checkout-sessions'`, `#step 6` `getPlat`: `'fetch failed'`, `#step 9` `blkLink`: `'SSRF drop'`), default `labelAt: 0.5` placed the label pill directly against the red `✕` midpoint marker. Set `labelAt: 0.32` (`#step 4`), `labelAt: 0.35` (`#step 6`), shifted `bCache` & `guard` to `x=400`, `attacker` to `x=85`, `metaSvc` to `x=720`, and set `labelAt: 0.76` (`#step 9`), clearing all `✕` markers and nodes cleanly.

## Verified Without Changes

- **Protocol facts & arithmetic:** Required Business Profile fields (`version`, `services`, `payment_handlers` required even if empty; `capabilities` optional; `supported_versions` leaf URIs); top-level `keys[]` RFC 7517 JWK Set (`Ed25519`/`EdDSA`, `EC P-256`/`ES256`, open vocabulary, private fields `d`, `p`, `q`, etc. forbidden); `UCP-Agent` RFC 8941 dictionary syntax (`profile="https://..."`) and MCP `params.arguments.meta["ucp-agent"]`; discovery error codes (`400 invalid_profile_url`, `424 profile_unreachable`, `422 profile_malformed`, MCP `-32001`, optional `continue_url`); 60-second TTL floor, unknown-`kid` refresh at most once per TTL floor per origin; SSRF controls (HTTPS, no `3xx`, RFC 6890 IP filtering including `169.254.169.254`, ≥ 128 KiB response cap, `503` + `Retry-After`) all verified against `v2026-08-25`. Arithmetic (`1 + 1 = 2` RTTs; `2 + 1 = 3` keys; `98% + 2% = 100%`) matches metrics and diagram tags.
- **Cross-lesson & style:** `<span class="term">` definitions (`well-known URI`, `Business Profile`, `Platform Profile`, `UCP-Agent`) have zero duplicates across Module 01; `summary` (106 chars ≤ 110) and `short` labels (≤ 13 chars) pass; zero em dashes; typographic apostrophes/quotes used throughout; `next` callout matches `Capability Intersection & Orphan Pruning` in `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `1, 2, 0, 3`), balanced option lengths, accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/profiles-discovery (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected desktop PNGs (`1`–`10`) and mobile dark PNG (`9.dark`, `390x844`), then deleted generated `shots/ucp--*.png`.
