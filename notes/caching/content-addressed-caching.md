# caching/content-addressed-caching: writer's notes

10 steps (`level: 'intermediate'`, `minutes: 10`): mutable storefront assets (`app.js`, `styles.css`, `Cache-Control: public, max-age=86400`) → deploy `v2` overwrite leaving 50% of shoppers with mixed `v1` JS + `v2` CSS (**version skew**) → short TTL compromise (`max-age=60`, `5%` skew, `64%` hit rate from `304` revalidation storms) → content-addressed hashed filenames (`sha256(bytes)` → `app.8f4c1a.js`) paired with `Cache-Control: public, max-age=31536000, immutable` (**RFC 8246**, `0%` skew, `99%` hits) → splitting out the **mutable entrypoint** (`index.html` with `Cache-Control: no-cache`, optionally paired with `Cache-Group-Invalidation` at edge) → uncached CI/OCI builds (`18 min` per commit) → remote build & OCI layer caching (**Bazel**, **Turborepo**, **Nix**, `action_digest`, `2 min`) → monotonic storage growth (`480 GiB`) and why blind TTL expiry breaks active base layers → **mark-and-sweep garbage collection** tracing live release manifests and active tags (`480 → 28 GiB`) → recap (`next` callout to `LLM KV Cache & Prefix Caching (RadixAttention)`).

World: `Shoppers` (`users`, orange), `CDN & Browser` (`zone` + `globe` box + `cached` `log`, teal), `Product page` (`service`, blue), `Deploy` (`gear`, amber), `Artifact Store` (`zone` + `box` + `blobs` `log`, violet), optional `CI Runner` (`code`, blue, Steps 6–10), and `info` panel. Uses custom `http` packet kind alongside standard `query`, `ack`, `meta`, `record`, and `fail`.

## Facts and how they were checked

- **HTTP directives & RFC 8246 (`immutable`):** Verified against `content/caching/facts/caching-2026.json` (`Cache-Control`, `max-age`, `no-cache`, `immutable`, `If-None-Match`, `Cache-Group-Invalidation`). Under RFC 8246, `immutable` signals that a fresh response body will not change, suppressing conditional `If-None-Match` (`304`) checks during explicit browser reloads.
- **RFC 9111 / `no-cache`:** Verified in `content/caching/facts/caching-2026.json`; `no-cache` allows storing the mutable `index.html` entrypoint while forcing revalidation before reuse so deployments flip hashed asset manifests atomically.
- **Content-addressed build & OCI caches:** Verified semantics of input hashing (`action_digest` covering source bytes, compiler version, flags, and environment variables in Bazel, Turborepo, and Nix) and `sha256` OCI image layer digests, plus reachability-based mark-and-sweep GC preserving pinned release manifests and active base layers.

## Numbers (`node -e` verified)

Traffic (`1,000 req/s`), skew percentages (`50%`, `5%`, `0%`), CI durations (`18 min → 2 min`), and store sizes (`4 → 8 → 24 → 64 → 480 → 28 GiB`) are explicitly marked illustrative:

- **1 day / 1 year TTLs:** `24 * 60 * 60 = 86400` s (`max-age=86400`); `365 * 24 * 60 * 60 = 31536000` s (`max-age=31536000`).
- **Step 3 (`max-age=60`, `64%` hit):** `1000 * (1 - 0.64) = 360 req/s` conditional `If-None-Match` / origin checks.
- **Steps 8–9 (Mark-and-sweep GC):** `480 - 28 = 452 GiB` reclaimed (`452 / 480 = 94.2%`, shown as `-94%`).

## Checks & visual inspection

- `npm run validate -- caching/content-addressed-caching`: `0 errors · 0 warnings`.
- `npm run content -- caching/content-addressed-caching --all`: `0 likely mistakes (!) · 0 to review (·)`. Deliberately silenced `continuity@step 2` and `continuity@step 3` in `checks.ignore` (with explanatory comment) because `edgeLog` overwrites mutable `v1` slots in place during version skew and after the 60 s TTL expires.
- `npm run facts -- caching`: `0` unknown names from `caching/content-addressed-caching` (`599` verified mentions across the subject; the single reported unknown `stale-replica` belongs to sibling draft `caching/multi-region-caching`).
- Inspected all 10 desktop PNGs (`1440×900`) and phone PNGs (`390×844` on Steps 6 and 9): moved `Deploy` and `pushBlob` (`fromSide: 'b'`) outside `Artifact Store`'s right edge and removed `Deploy` tags so `push`/`sweep`/`v3` links never cross `storeZone` titles or tags; adjusted `toOrigin` and `toStore` `labelAt` (`0.78`) and `cdnZone` width (`226`) so pills clear zone borders cleanly. Deleted all `shots/caching--content-addressed-caching--*.png` screenshots afterwards.
