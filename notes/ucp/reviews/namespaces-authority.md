# Review: `ucp/namespaces-authority` — Reverse-Domain Namespaces & Authority Binding

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/overview/index.md` (§Namespace Governance, §Naming Convention, §Authority Binding, §Derivation algorithm, §Enforcement)
  - `docs/documentation/core-concepts.md` (§Namespace Governance, e.g. `org.acme.loyalty`)
  - `source/schemas/common/types/reverse_domain_name.json`
  - `content/ucp/lab/run-experiments.mjs` & `notes/ucp/lab.md` (§1 Authority Binding Derivation)

## Findings & Fixes

1. **Naming-shape phrasing vs vendor examples (`#step 4`, `#step 10`):**
   - *Before → After:* `#step 4` prose implied `com.hearthandroam.giftwrap` had three `{reverse-domain}.{service}.{capability}` parts while simultaneously giving a 3-segment vendor ID (`com.hearthandroam` + `giftwrap`); `#step 10` repeated the same phrasing. Clarified `#step 4` and `#step 10` to distinguish canonical `{reverse-domain}`, `{service}`, and `{capability}` (`dev.ucp.shopping.checkout`) from vendor-scoped extension names under the seller's domain (`com.hearthandroam.giftwrap`, `com.example.giftwrap`), split into concise sentences under 25 words without exceeding `long-text` token bounds.
   - *Evidence:* `overview/index.md` §Naming Convention (`{reverse-domain}.{service}.{capability}`), `core-concepts.md` (`org.acme.loyalty`), and `reverse_domain_name.json` (`com.example.loyalty_gold`).
2. **Diagram geometry & label overlap (`#step 6`, `#step 8`):**
   - *Before → After:* In `#step 6` (`toEvil`: `MUST NOT fetch`) and `#step 8` (`toEvil`: `rejected`), `labelAt` defaulted to `0.5`, placing the link label directly over the red `✕` midpoint marker of `style: 'fail'`. Shifted `verifier` from `x=365` to `x=340` and set `labelAt: 0.24` (`#step 6`) and `labelAt: 0.76` (`#step 8`) so both labels clear the `✕` marker and endpoints.
3. **Node sublabel clarity (`#step 8`):**
   - *Before → After:* `ucpOrg` box had `label: 'ucp.dev'` with `sub: 'ucp.dev / example'`, repeating `ucp.dev`. Changed `sub` to `'& example.com'`.
4. **Dedicated recap visual (`#step 10`):**
   - *Before → After:* `#step 10` reused `step9Scene` verbatim with no visual change. Added `recapScene` (`verifier` showing `'4-step derivation'`, panel `'Reverse-DNS & binding'`) and matching `changes` lines (`['+ Reverse-DNS & binding summary', '− Provenance, not trust panel']`).

## Verified Without Changes

- **Protocol facts:** `dev.ucp.*` reserved for UCP governing body; Authority Binding applies to entities with remote `schema` URLs (`capabilities`, `services`, `payment_handlers`); 4-step WHATWG URL derivation (`https` required, no `user:pass@` userinfo, ≥ 2 registered domain labels rejecting IPs like `203.0.113.10` and `localhost`, normalized lowercase/punycode/trailing-dot-stripped reversed `authority_prefix`, exact match or dot-aligned prefix blocking `com.examplecorp.pay` from `example.com` and `cdn.example.com` for `com.example.pay`); provenance-not-trust semantics, `3xx` redirect ban, SSRF separation, and HTTPS-only un-bound `spec` URLs all verified against `overview/index.md` and `run-experiments.mjs`.
- **Cross-lesson & style:** `<span class="term">` definitions (`reverse-domain naming`, `Authority Binding`, `provenance`) have zero duplicates across Lessons 1–2; `summary` (107 chars ≤ 110) and `short` labels (≤ 11 chars ≤ 13) pass; zero em dashes; typographic quotes/apostrophes used throughout; `next` callout matches `Discovery Profiles (/.well-known/ucp & UCP-Agent)` in `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `1, 2, 0, 3`), balanced option lengths, accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/namespaces-authority (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected desktop PNGs (`1`–`10`) and mobile dark PNG (`7.dark`, `390x844`), then deleted generated `shots/ucp--*.png`.
