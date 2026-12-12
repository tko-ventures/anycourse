# caching/http-caching-rfc9111: writer's notes

11 steps (`level: 'beginner'`, `minutes: 11`): direct transatlantic reads (`180 ms` RTT, `100 MB/s` egress) → `Cache-Control: public, max-age=300` with ticking `Age: 120` header (`300 − 120 = 180 s` remaining in browser) → `s-maxage=3600` splitting shared CDN (`3,600 s`) vs private browser (`300 s`) freshness → common `no-cache` trap (`no-cache` still stores entries and forces origin validation; `no-store` forbids storage completely) → conditional `ETag: "v1"` + `If-None-Match` → `304 Not Modified` (`0.5 KB` headers skip `100 KB` body) → `public` rule leaking Shopper 1's `/cart` to Shopper 2 → `Cache-Control: private, no-store` protecting `/cart` → `Vary: Accept-Encoding` separating `br` and `gzip` variants safely → `Vary: User-Agent` shattering hit rate across thousands of shards → `must-revalidate` blocking stale reuse (`504`) during origin `502` outages → recap (`next` callout to `Modern Edge Standards: Targeted Control, Cache-Groups & No-Vary-Search`).

World: `Browsers` (`zone` holding `Shoppers` `users` orange + `local` `log`), `CDN Edge` (`zone` holding `CDN Edge` `globe` teal + `edge` `log`), `Product page` (`service` blue, `Origin`), `Admin` (`gear` amber), optional `Shopper 2` (`user` orange, steps 6–8), and `info` header-trace panel. Uses custom packet kind `http` (`HTTP / CDN response`) in `legend` and flows.

## Facts and how they were checked

- **RFC 9111 (*HTTP Caching*) directives & headers:** Verified against `content/caching/facts/caching-2026.json` (`Cache-Control`, `max-age`, `s-maxage`, `Age`, `no-cache`, `no-store`, `must-revalidate`, `ETag`, `If-None-Match`, `Vary`) and canonical claim `http-caching-rfc` (`RFC 9111`) in `content/caching/subject.js`.
- **Freshness & `Age` rules (RFC 9111 §4.2, §5.2.2):** Shared caches prefer `s-maxage` over `max-age`; private caches ignore `s-maxage` and subtract `Age` from `max-age` (`300 − 120 = 180 s`).
- **`no-cache` vs `no-store` (RFC 9111 §5.2.2.4–5):** `no-cache` permits storage in both shared and private caches while requiring origin validation before reuse; `no-store` forbids storing any part of the response.
- **Conditional validation (RFC 9111 §4.3):** `If-None-Match` matching `ETag` returns `304 Not Modified` without a message body, cutting egress while still paying the validation RTT.
- **`public`, `private`, `Vary`, and `must-revalidate` (RFC 9111 §4.1, §5.2.2):** `private` forbids shared caches from storing user-specific responses like `/cart`; `Vary` adds listed request headers to the secondary cache key; `must-revalidate` strictly forbids serving expired copies when origin validation fails.

## Numbers (`node -e` verified)

Traffic (`1,000 req/s`), latencies (`12 ms` edge hit, `180 ms` origin RTT), and payload sizes (`100 KB = 0.1 MB` uncompressed, `30 KB = 0.03 MB` compressed, `0.5 KB = 0.0005 MB` `304` headers) are marked illustrative:

- **Step 1 (Direct):** `1000 × 0.1 = 100 MB/s`, `180 ms` TTFB.
- **Step 2 (`max-age=300`, `95%` hit):** `50 req/s`, `50 × 0.1 = 5 MB/s`, `(950×12 + 50×180)/1000 = 20.4 → 20 ms`.
- **Step 3 (`s-maxage=3600`, `99%` hit):** `10 req/s`, `10 × 0.1 = 1 MB/s`, `(990×12 + 10×180)/1000 = 13.68 → 14 ms`.
- **Step 4 (`no-cache`, no `ETag`):** `1000 req/s`, `100 MB/s`, `180 ms`, `0%` edge hit.
- **Step 5 (`no-cache` + `ETag` `304`):** `1000 req/s`, `1000 × 0.0005 = 0.5 MB/s`, `180 ms`, `0%` edge hit.
- **Step 6 (`public` `/cart` leak):** `10 req/s`, `1 MB/s`, `14 ms`, `99%` unsafe edge hit.
- **Step 7 (`private, no-store` `/cart`):** `900` catalog (`99%` = `9` misses) + `100` `/cart` = `109 req/s`, `10.9 MB/s`, `(891×12 + 109×180)/1000 = 30.312 → 30 ms`, `891/1000 = 89.1 → 89%`.
- **Step 8 (`Vary: Accept-Encoding`, `30 KB`):** `900` catalog (`98%` = `18` misses) + `100` `/cart` = `118 req/s`, `118 × 0.03 = 3.54 ≈ 3.5 MB/s`, `(882×12 + 118×180)/1000 = 31.824 → 32 ms`, `88%`.
- **Step 9 (`Vary: User-Agent`):** `900` catalog (`10%` = `810` misses) + `100` `/cart` = `910 req/s`, `910 × 0.03 = 27.3 MB/s`, `(90×12 + 910×180)/1000 = 164.88 → 165 ms`, `9%`.
- **Step 10 (`must-revalidate` + `502`):** `0 req/s`, `0 MB/s`, `180 ms` warning TTFB, `0%` edge hit.
- **Step 11 (Recap):** Steady RFC 9111 policy (`118 req/s` neutral `tone: 'none'`, `3.5 MB/s`, `32 ms`, `88%`).

## Checks & visual inspection

- `npm run validate -- caching/http-caching-rfc9111`: `0 errors · 0 warnings`.
- `npm run content -- caching/http-caching-rfc9111 --all`: `0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore` needed).
- `npm run facts -- caching`: `566 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Inspected all 11 desktop PNGs (`1280×800`) and phone PNG (`390×844` on step 6): shortened `reqLink` to `'GET'` so it clears zone borders cleanly, removed animated `meta` packet flow on the short vertical `'policy'` link so it never overlaps the pill, switched Step 6 `s2` link from `style: 'fail'` (unwanted `✕`) to `style: 'dashed', tone: 'red'`, and set explicit metric tones on Recap so `118 req/s` and `3.5 MB/s` do not flash red relative to Step 10's `0` during outage. Deleted all `shots/caching--http-caching-rfc9111--*.png` files afterwards.
