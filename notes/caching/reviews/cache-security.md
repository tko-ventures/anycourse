# Independent Review: `caching/cache-security`

- **Lesson:** `Web Cache Poisoning, Cache Deception & Tenant Isolation` (`content/caching/lessons/cache-security.js`, 11 steps, 4 quiz questions)
- **Reviewer:** Independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, and live `valkey/valkey:9` (`9.2.2`) and `redis:8` (`8.12.2`) containers.

## 1. Empirical & Factual Checks

- **Web Cache Poisoning (`X-Forwarded-Host`, cache busters, `Vary`):**
  - Unkeyed `X-Forwarded-Host` with `?cb=1` cache buster isolates reflection probing before poisoning `/products/A` on expiry/miss (`900` req/min illustrative rate explicitly noted in Step 1 body and callout).
  - `Vary` caveats checked against RFC 9111 §4.1: `Vary: X-Forwarded-Host` advertises trusted origin headers in public responses, breaks across proxies that normalize/fold/drop forwarding headers differently, and shards edge RAM across arbitrary attacker values.
- **Web Cache Deception (path-mapping discrepancy, `Cache-Control: private, no-store`):**
  - Verified against RFC 9111 §5.2.2: `private` forbids shared caches from storing responses; `no-store` forbids all caches (shared and browser) from storing request/response data; `no-cache` still permits storage with origin revalidation.
  - Path-delimiter/suffix discrepancies (`/account/orders;x.css` and `/account/orders/x.css`) vs extension-based `.css` caching accurately require explicit `Cache-Control` + `Content-Type` checks, `private, no-store`, and aligned path parsing.
- **Valkey 9.2 `ACL SETROLE` vs Redis 8 `ACL SETUSER`:**
  - Verified directly in ephemeral containers:
    - `docker run --rm valkey/valkey:9` (`valkey_version:9.2.2`): `ACL HELP` includes `SETROLE`, `DELROLE`, `GETROLE`, `ROLES`; `ACL SETROLE tenant-a +@read +@write -@dangerous ~tenant:a:*` → `OK`; `ACL SETUSER svc-a on ">secretpass" role=tenant-a` → `OK`; `ACL DRYRUN svc-a GET tenant:a:product:A` → `OK`; `ACL DRYRUN svc-a GET tenant:b:product:A` → `User svc-a has no permissions to access the 'tenant:b:product:A' key`; `valkey-cli --user svc-a --pass secretpass GET tenant:b:product:A` → `NOPERM No permissions to access a key`.
    - `docker run --rm redis:8` (`redis_version:8.12.2`): `ACL HELP` omits `SETROLE`; `ACL SETROLE ...` → `ERR unknown subcommand 'SETROLE'. Try ACL HELP.`; `ACL SETUSER svc-a on ">secretpass" +@read +@write -@dangerous ~tenant:a:*` → `OK`; `ACL DRYRUN svc-a GET tenant:b:product:A` → `User svc-a has no permissions to access the 'tenant:b:product:A' key`.

## 2. Recomputed Metrics, Text & Quiz Stats (`node -e`)

- **Metric transitions across Steps 1–11:**
  - `poisonedResp`: `0 → 0 → 900 (bad) → 0 (good) → 0 → 0 → 0 → 0 → 0 → 0 → 0`
  - `piiLeaked`: `0 → 0 → 0 → 0 → 0 → 45 (bad) → 0 (good) → 120 (bad) → 0 (good) → 0 → 0`
  - `keyedInputs`: `'path + query'` → `'path + query' (warn)` → `'path + query' (bad)` → `'path+q (strip)' (good)` → `'Vary (fragile)' (warn)` → `'path + .css ext' (bad)` → `'norm path + policy' (good)` → `'norm path + policy' (warn)` → `'path+q+tenant_id' (good)` → `'path+q+tenant_id'` → `'path+q+tenant_id'`
  - `aclIsolated`: `'none'` (1–7) → `'collision!' (bad)` (8) → `'app prefix only' (warn)` (9) → `'~tenant:<id>:*' (good)` (10) → `'~tenant:<id>:*'` (11)
- **Step text (`node -e`):** `summary` 95 chars (`≤ 110`); 11 steps (`short` 5–13 chars); body word counts `[53, 73, 50, 51, 50, 60, 55, 47, 48, 58, 98]`; max sentence lengths `≤ 25` words per step.
- **Quiz (`node -e`):** 4 questions, answers `[2, 0, 3, 1]` (all positions used), option character lengths: Q1 `[76, 77, 75, 77]`, Q2 `[76, 76, 76, 76]`, Q3 `[78, 77, 77, 76]`, Q4 `[75, 77, 75, 77]`.
- **`next` callout & `continuity` ignores:**
  - Step 11 `next` callout matches `content/caching/subject.js` lesson 26 (`Observability, Hot-Key Detection & Safe Warming`) in exact title and direction.
  - `checks: { ignore: ['continuity@step 6', 'continuity@step 8'] }` verified via `checkContent` with empty `ignore`: only `continuity@step 6` (`edgeLog shrank`, `edgeLog offset 1 changed key`) and `continuity@step 8` (`edgeLog shrank`) fire, both deliberate because `edgeLog` clears old scenario slots when pivoting from `Vary` shards (Step 5) to Cache Deception (Step 6) and Tenant Isolation (Step 8).

## 3. Edits Made

- **`legend`:** Added `['ack', 'Valkey reply']` and `['record', 'cache write']` so every packet kind used in `flows` (`query`, `http`, `ack`, `record`, `inval`, `fail`) appears in the lesson legend per `docs/AUTHORING.md`.
- **Diagram links (`atkLink`, `tenantBLink`, `guardVkLinks`):**
  - Adjusted `atkLink` and `tenantBLink` from `mid: 0.56, labelAt: 0.48` → `mid: 0.24, labelAt: 0.46` so link labels (`?cb=1`, `GET /A`, `stripped`, `probes`, `steal PII`, `401/404`, `Tenant B`, `tenant:b`) sit cleanly outside the `CDN EDGE` zone border.
  - Adjusted `guardVkLinks` `labelAt: 0.65` → `labelAt: 0.34` so `~tenant:a:*` sits on the horizontal segment above `VALKEY L2` rather than crossing its top border.
- **Step #2 (`body`):** Split the 25-word second sentence, clarified the `<span class="term">cache buster</span>` glossary definition, and glossed `<script src>` as `(XSS)` (max sentence length 26 → 17 words).
- **Step #5 (`body`):** Added shard-churn impact (`Arbitrary values also shard edge RAM across redundant copies`) so prose matches the `edgeLog` (`A1`, `shards`), `shoppers` tag (`cache churn`), `changes`, and `info` panel.
- **Step #6 (`body`):** Clarified the `;` path-delimiter mechanism and tightened sentences (max sentence length ≤ 25 words).
- **Step #9 (`body`):** Tightened `<span class="term">tenant prefix</span>` phrasing into a self-contained glossary definition.
- **Step #10 (`body` & `info` panel):**
  - Expanded `<span class="term">key-pattern ACL</span>` (`an Access Control List glob scoping allowed keys inside Valkey L2`) so `ACL` is defined on first glossary appearance.
  - `#10: '! ACL DRYRUN svc-a GET tenant:b:product:A → NOPERM'` → `'! (as svc-a) GET tenant:b:product:A → NOPERM'` (live `valkey/valkey:9` verified that `ACL DRYRUN` outputs `"User svc-a has no permissions..."`, while running `GET` as `svc-a` outputs `NOPERM`).
- **Quiz #3 (`options[2]`):** `'while leaving semicolon rules apart'` → `'and leave semicolon rules unaligned'` (idiomatic wording, same 77-char length).

## 4. Verification Results

- `npm run validate -- caching/cache-security`: **0 errors · 0 warnings**.
- `npm run content -- caching/cache-security --all`: **0 likely mistakes (!) · 0 to review (·)**.
- `npm run facts -- caching`: **742 mentions of known names · 0 names not in `caching/facts/caching-2026.json`**.
- Screenshots rendered for all 11 desktop steps (`npm run shot -- caching/cache-security all`) plus mobile Step 6 (`npm run shot -- caching/cache-security 6 --size 390x844`), visually inspected via `read_file`, confirmed clean, and deleted (`shots/caching--cache-security--*.png`).

## 5. Open Doubts

- None.
