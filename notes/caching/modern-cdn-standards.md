# caching/modern-cdn-standards: writer's notes

11 steps (`level: 'intermediate'`, `minutes: 11`): single `Cache-Control: max-age=300` compromise → `s-maxage=3600` leaking into intermediate shared proxies (`Corp proxy`) → RFC 9213 `CDN-Cache-Control` isolating edge vs browser/proxy TTLs → RFC 9211 `Cache-Status` diagnostic format → RFC 5861 `stale-while-revalidate` & `stale-if-error` → RFC 8246 `immutable` skipping reload 304 checks → ad-tracking query parameter fragmentation (`?utm_source=...&fbclid=...`) → `No-Vary-Search` Structured Fields normalization (`key-order`, `params`, `except`) → 400-URL stale price purge storm → RFC 9875 `Cache-Groups` & `Cache-Group-Invalidation` → recap (`next` callout to `CDN Topology: PoPs, Origin Shield & Collapsed Forwarding`).

World: `Shoppers` (`users`, orange), `Corp proxy` (`layers`, slate, Steps 1–3), `CDN Edge` (`zone` + `Edge PoP` `globe` box + `edge cache` `log`, teal), `Origin API` (`service`, blue), `Admin` (`gear`, amber, Steps 9–11), and `info` header panel. Uses custom packet kinds `http` and `inval` from `content/caching/subject.js`.

## Facts and how they were checked

- **RFC 9213 (`CDN-Cache-Control`):** Verified targeted cache-control precedence and isolation of CDN directives from `Cache-Control` (`s-maxage` affects all RFC 9111 shared caches including corporate/ISP forward proxies; `CDN-Cache-Control` and vendor-prefixed variants such as `Cloudflare-CDN-Cache-Control` target only CDNs).
- **RFC 9211 (`Cache-Status`):** Verified Structured Fields list ordering (origin-nearest to edge-nearest) and parameter semantics: `hit`, integer `ttl` (negative when serving stale inside grace windows), `fwd` (`miss`, `uri-miss`), and `fwd-status`.
- **RFC 5861 (`stale-while-revalidate`, `stale-if-error`) & RFC 8246 (`immutable`):** Verified against RFC specifications and `content/caching/facts/caching-2026.json`; `immutable` skips conditional `If-None-Match` reload checks during the freshness lifetime (`31536000` s = 1 year for hashed bundles).
- **`No-Vary-Search` (`draft-ietf-httpbis-no-vary-search` / Chromium & Firefox):** Verified Structured Fields dictionary syntax: `key-order`, `params=("utm_source" "fbclid")`, and `params, except=("q" "page")`, noting that `except` pairs with bare boolean `params` rather than `params=(...)`.
- **RFC 9875 (`Cache-Groups` & `Cache-Group-Invalidation`):** Verified Structured Fields string-list syntax (`"cat-shoes", "sale"` with required double quotes) and the safety requirement that caches act on `Cache-Group-Invalidation` only on responses to unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`) and ignore it on safe `GET`/`HEAD` requests.

## Numbers (`node -e` verified)

All traffic and hit-rate figures are explicitly marked illustrative around `1,000 req/s` total edge traffic:

- **Step 1:** `1000 * (1 - 0.91) = 90 req/s` (`edgeHit: 91`, `browserMaxAge: 300`, `originRps: 90`)
- **Steps 2–4:** `1000 * (1 - 0.95) = 50 req/s` (`edgeHit: 95`, `browserMaxAge: 60`, `originRps: 50`)
- **Step 5:** `1000 * (1 - 0.97) = 30 req/s` (`edgeHit: 97`, `browserMaxAge: 60`, `originRps: 30`)
- **Step 6:** `1000 * (1 - 0.98) = 20 req/s`; `365 * 24 * 60 * 60 = 31536000` s (`edgeHit: 98`, `browserMaxAge: 60` for HTML, `originRps: 20`)
- **Step 7:** `1000 * (1 - 0.49) = 510 req/s` (`edgeHit: 49`, `originRps: 510`)
- **Steps 8–11:** `1000 * (1 - 0.98) = 20 req/s` (`edgeHit: 98`, `originRps: 20`; `purgeUrls: 400` in Step 9 → `1` in Steps 10–11)

## Checks & visual inspection

- `npm run validate -- caching/modern-cdn-standards`: `0 errors · 0 warnings`.
- `npm run content -- caching/modern-cdn-standards --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `449 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 11 desktop PNGs (`1280×800`) and phone PNGs (`390×844` on steps 7 and 10): moved `Corp proxy` left (`x: 212`) with `corpToEdge` `mid: 0.22` to open clear space beside `CDN Edge`, shifted `toEdge` `labelAt` (`0.36`/`0.38`) clear of packet midpoints, and narrowed `info` panel (`x: 266, w: 420`) for wide clearance next to `Admin` and `PATCH /prices` links. Deleted all `shots/caching--modern-cdn-standards--*.png` screenshots afterwards.
