# Review: `caching/cdn-topology-shielding`

Independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `content/caching/subject.js`, `notes/caching/plan.md`, and IETF RFCs 9111, 5861, 9211, 9213, and 9875.

## Verdict

Passed after fixing the RFC 9875 `Cache-Group-Invalidation` flow, diagram/text alignment on shield failover and bypass, legend completeness, glossary standalone definitions, and `goals` step mapping.

## Factual & RFC Changes Made

- **Step 7 & Quiz Q3 (`Cache-Group-Invalidation`, RFC 9875):** Fixed `"Admin sends Cache-Group-Invalidation"` + direct `Admin -> Origin Shield` purge flow (before) → Admin routes `PATCH /A` through `Origin Shield` to `Origin API`, and `Origin API` replies with `Cache-Group-Invalidation: "sku-A"` (after), matching RFC 9875 §3 (`Cache-Group-Invalidation` is a response header on unsafe methods) and `content/caching/facts/caching-2026.json`. Aligned `"shoes"` between Step 7 body and panel, and changed unexplained `u2s` label `'sync tag'` → `'async SWR'`.
- **Step 8 (`shield2`, RFC 5861 §4):** Updated `Failover Shield` sublabel from `'backup L2'` → `'2 regional L2s'` and clarified `"across 2 cold backup shields"` so `10 × 2 = 20` fetches (`2× fetch`, `220 req/s`) and `95 ms` p95 match the diagram. Tightened `returns 5xx` → `returns 500–504` in the `stale-if-error=300` callout per RFC 5861 §4.
- **Step 6 (`Cache-Control` citations):** Cited `(RFC 9111 / RFC 5861)` for `s-maxage=300, stale-while-revalidate=60` alongside the RFC 9213 `CDN-Cache-Control` callout.
- **Step 9 (`Safe bypass` & `settledScene`):** Clarified that `Cache-Control: private, no-store` applies to responses while `POST`/`PUT`, cookies, and `Authorization` arrive on requests; updated callout to cite RFC 9211 `fwd=bypass` instead of `collapsed`; changed `rUs` link label in `settledScene` from `'GET'` → `'GET, POST'` to match the outgoing `POST / private` bypass link.
- **Legend (`ack`):** Added `['ack', 'SQL reply']` to `legend` because Steps 6–10 use `back: 'ack'` on the `Origin API -> Database` (`o2d`) flow.
- **Goals:** Split `goals` cleanly so Step 7 (`Hiding rebuilds with soft purge, SWR, and tag-based ISR`), Step 8 (`Handling shield hop latency and health-checked failover`), and Step 9 (`Bypassing collapsed forwarding on private and POST requests`) align 1:1 with the step that completes them.
- **Next callout (Step 10):** Verified exact title match with `content/caching/subject.js` (`DB Buffer Pools, OS Page Cache & Incremental SQL Caches`).

## Learnability & Glossary Fixes

- **Steps 4, 5, 6, 7, 8 (`<span class="term">`):** Rewrote the single enclosing sentence around `edge stampede`, `collapsed forwarding`, `soft purge`, `Incremental Static Regeneration`, and `shield failover` so each extracted glossary sentence stands alone cleanly while keeping every sentence ≤ 25 words (57–96 words per step).
- **Steps 2 & 3:** Clarified `within one second` for `20 × 200 = 4,000` extra fetches pushing Origin load to `4,200 req/s`, and replaced unnamed `'US PoP 1'` → `'A US PoP'`.
- **Step 5 & Quiz Q2 (`why`):** Replaced JS-specific `'single promise'` → `'single in-flight fetch'`.

## Quiz Fixes

- **Q2 (option 3):** Replaced implausible distractor `'routes callers round-robin to database'` → `'routes callers directly to Origin API'`.
- **Q3 (`q` & `why`):** Updated `q` to show Admin sending `PATCH` through the CDN and Origin API replying with `Cache-Group-Invalidation: "sku-A"`, and updated `why` (`'one background fetch'` → `'background fetches'`) for the 3 invalidated pages.
- Checked answer distribution (`[2, 0, 3, 1]`) and option lengths (`[59, 57, 58, 59]`, `[66, 64, 67, 64]`, `[66, 66, 64, 66]`, `[63, 65, 65, 64]`).

## Arithmetic & Verification (`node -e` + CLI + Screenshots)

- Recomputed all illustrative figures (`10,000 req/s`, 98% hit rate): `10000 * (1 - 0.98) = 200`, `20 * 200 = 4000`, `200 + 4000 = 4200`, `20 * 1 = 20`, `200 + 20 = 220`, `200 + 5000 = 5200`, `5000 - 1 = 4999`, `200 + 1 = 201`, `200 + 3 = 203`, `10000 - 3 = 9997`, `10 * 2 = 20`, `200 + 20 = 220`, `200 + 40 = 240`.
- `npm run validate -- caching/cdn-topology-shielding`: 0 errors, 0 warnings.
- `npm run content -- caching/cdn-topology-shielding --all`: 0 likely mistakes (`!`), 0 to review (`·`).
- `npm run facts -- caching`: 565 mentions of known names, 0 unknown names.
- Inspected desktop (`1–10` initially, `4,5,6,7,8,9,10` after edits) and mobile `390x844` (`5,8,9`) PNGs: shifted `popUs`/`popEu`/`popAp` from `x: 218` → `226` and set `settledScene` `rUs` `mid: 0.34, labelAt: 0.42` so `'GET, POST'` clears `'bypass POST/private'` cleanly on desktop and mobile. Deleted all `shots/caching--cdn-topology-shielding--*.png` files afterwards.

## Open Doubts

- All traffic, latency, and capacity values in this lesson (`10,000 req/s`, `18 ms`, `25 ms` shield hop, `150 ms` render, `420/610 ms` overload p95) are illustrative storefront figures (explicitly marked illustrative in Step 1); actual shield hop penalties depend on PoP-to-shield backbone proximity and persistent connection pooling.
