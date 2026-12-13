# Review: `caching/modern-cdn-standards`

Independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `content/caching/subject.js` (`claims`), and primary IETF specifications.

## Verdict

Passed after targeted factual, quiz, glossary-definition, and clarity fixes.

## Factual & RFC Changes Made

- **Step 4 (`Cache-Status`, RFC 9211):** `(<code>fwd=miss</code> or <code>uri-miss</code>)` → `(<code>fwd=miss</code> or <code>fwd=uri-miss</code>)` (in RFC 9211, `uri-miss` is a token value of `fwd`, not a standalone boolean token; verified multi-hop ordering `shield; hit; ttl=900, edge; fwd=miss` places origin-nearest first and edge-nearest last, and `ttl` is negative when serving stale).
- **Step 5 & Step 11 (`stale-while-revalidate` & `stale-if-error`, RFC 5861):** Changed `"adds two resilience directives to CDN-Cache-Control"` → `"defines two resilience directives usable in CDN-Cache-Control"` (RFC 5861 predates RFC 9213, which pulls from the HTTP Cache-Control Directives registry), and narrowed `5xx` → `500–504` per RFC 5861 Section 4.
- **Step 10 (`Cache-Groups` & `Cache-Group-Invalidation`, RFC 9875):** Removed `"atomically"` (`"purges all 400 tagged pages atomically"` → `"drops all 400 tagged pages in one operation"`) since RFC 9875 specifies non-cascading same-origin invalidation rather than distributed atomicity; updated callout to cover case-sensitivity, single-origin scope, non-cascading rule, and `GET`/`HEAD` ignoring without duplicating body prose.
- **Metrics label (`purgeUrls`):** Renamed label `'Purge URLs'` → `'Purge targets'` (keeping key `purgeUrls` per `notes/caching/plan.md`) and aligned Step 9/10 `changes` so value `1` in Steps 10–11 accurately represents 1 group target rather than 1 URL.

## Learnability & Glossary Fixes

- **Step 2 (`shared cache`):** Removed redundant `<span class="term">` wrapper because `shared cache` is already defined in the preceding lesson (`caching/http-caching-rfc9111`, Step 2), which wins in the built-in glossary.
- **Steps 3, 4, 7, 8, 10 (`<span class="term">` sentences):** Rewrote the single enclosing sentences for `targeted cache control`, `Cache-Status`, `cache key fragmentation`, `No-Vary-Search`, and `Cache-Group-Invalidation` so each extracted glossary sentence stands alone as a clear definition while keeping every sentence ≤25 words.
- **Step 8 & Step 11:** Tightened Step 8 `callout` and Step 11 third takeaway bullet (from 28 words to 24 words).
- Verified `next` callout on Step 11 matches `content/caching/subject.js` (`CDN Topology: PoPs, Origin Shield & Collapsed Forwarding`).

## Quiz Fixes

- **Q1 (option 2):** Clarified `"use CDN-Cache-Control: max-age=3600"` → `"move 3600 s into CDN-Cache-Control"` (keeping `s-maxage=3600` in `Cache-Control` would still trap corporate proxies).
- **Q3 (`why`):** Added explicit note explaining why option 2 (`params=("utm_source")`) leaves `fbclid` uncollapsed.
- **Q4 (option 2):** Fixed self-contradictory distractor (`Cache-Groups: "sale" without quotes on GET responses`) → `Origin API sends unquoted Cache-Group-Invalidation: sale on PATCH`.

## Arithmetic & Checks (`node -e` + CLI)

- Recomputed all illustrative `1,000 req/s` traffic figures: `1000 * (1 - 0.91) = 90`, `1000 * (1 - 0.95) = 50`, `1000 * (1 - 0.97) = 30`, `1000 * (1 - 0.98) = 20`, `1000 * (1 - 0.49) = 510`, and `365 * 24 * 60 * 60 = 31536000` s.
- `npm run validate -- caching/modern-cdn-standards`: 0 errors, 0 warnings.
- `npm run content -- caching/modern-cdn-standards --all`: 0 likely mistakes (`!`), 0 review items (`·`).
- `npm run facts -- caching`: 565 mentions of known names, 0 unknown names.
- Inspected desktop PNGs (`1–11` initially, `2,3,4,5,7,8,9,10,11` after edits) and phone `390x844` PNGs (`7, 10` initially, `7` after edits); deleted all `shots/caching--modern-cdn-standards--*.png` files.

## Open Doubts

- `No-Vary-Search` remains an IETF `httpbis` draft (`draft-ietf-httpbis-no-vary-search`) rather than a numbered RFC yet, and browser/CDN support varies across engines (e.g., Chromium/Firefox support vs varying CDN vendor support). The lesson avoids citing a numbered RFC for `No-Vary-Search`, matching `caching-2026.json`.
