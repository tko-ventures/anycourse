# Review: `caching/content-addressed-caching`

Independent review against `docs/REVIEW.md`, `docs/GROUND-TRUTH.md`, `docs/AUTHORING.md`, `content/caching/facts/caching-2026.json`, `content/caching/subject.js`, and primary HTTP/build/OCI specifications.

## Verdict

Passed after targeted factual, glossary-definition, continuity/visual, and quiz fixes.

## Factual & Spec Changes Made

- **Goal 4, Step 7, Step 10 (`action_digest` vs OCI layer digests):**
  - Goal 4: `How remote build caches and OCI layers reuse action_digest keys` → `How remote build caches reuse action_digest keys and OCI stores sha256 layers`.
  - Step 7 body & `info` panel: Clarified that remote build caches (Bazel REAPI `action_digest`, Turborepo task hashes, Nix derivations) hash source bytes, compiler flags, and environment variables to look up prebuilt outputs, whereas OCI container registries address each layer directly by the `sha256` digest of its blob bytes. Fixed contradiction in Step 7 `info` panel (`+ Bazel / Turborepo / Nix fetch prebuilt B1` → `+ Reuse 9/10 cached targets (B0, L1)`, matching `9/10 targets hit` and `B1 new` in `blobs`), and explicitly noted the `24 → 64 GiB` store growth in prose.
  - Step 10 (`settledScene` `info` panel & Recap bullet 4): Changed `+ CI + OCI: action_digest cache` → `+ CI + OCI: digest reuse` and separated build-cache input hashing (`action_digest`) from OCI layer byte hashing (`sha256`).
- **Step 9 & Step 10 (Mark-and-sweep root set vs swept releases):**
  - Step 9 previously stated `"and the last three releases"` (`deploy` `sub: 'keep 3 rel'`) while sweeping `J1, C1` (`v1`) and `J2, C2` (`v2`) out of only 3 releases (`v1–v3`). Updated Step 9 prose, `deploy` sub (`live roots`), and `info` panel (`> Mark roots: live manifests + OCI + CI`) to trace active/live release manifests, OCI tags, and CI branch caches (keeping the `last N` rollback advice in the callout).
- **Step 2 & Step 3 (Skew causality & `360 req/s` clarity):**
  - Step 2: Clarified that cached `app.js` (`v1`) collides with uncached or expired CSS (`v2`).
  - Step 3: Connected the diagram's `360 req/s` (`36%` of `1,000 req/s` at `64%` hit rate) directly into Step 3 prose, and updated `store` sub `360 req/s 304s` → `360 req/s checks`.
- **Steps 4 & 10 (Hash filename & `blobs` continuity):**
  - Aligned Step 4 `changes` (`app.8f4c1a.js` → `app.c29b04.js` for `v2`) with Step 4 body, Step 5 panel, and Quiz Q1.
  - Updated Step 10 `settledScene` `edgeLog` marks (`app.c29b` / `css.7a11` → `app.e51d` / `css.9b40` for `v3` `J3, C3`), and aligned Step 10 `blobs` + `changes` to `L1, B1, and J3` (matching Step 9's kept blobs instead of introducing `C3` into `blobs`).

## Learnability, Glossary & Layout Fixes

- **Step 4 (`immutable`):** Removed redundant `<span class="term">` wrapper (`<code>immutable</code>` instead) because `immutable` is already defined earlier in lesson order (`caching/modern-cdn-standards`, Step 6, which wins in the built-in glossary), bringing duplicate `<span class="term">` entries across `caching` to `0`. Still clarified `immutable` in-place ("promises bytes never change while fresh, skipping reload 304 checks").
- **Step 7 (`action_digest`) & Step 9 (`mark-and-sweep garbage collection`):** Rewrote the single enclosing sentences containing `<span class="term">` so each extracted glossary sentence defines the term standalone while keeping all sentences ≤24 words.
- **Diagram (`toStore` `labelAt`):** Adjusted `toStore` `labelAt` from `0.78` → `0.84` so the `1 yr` / `304s` badge sits cleanly inside `Artifact Store` rather than straddling the `storeZone` left border (verified visually across Steps 3–10).
- **Verified `checks.ignore` & `next`:** Confirmed `continuity@step 2` and `continuity@step 3` are justified because mutable `edgeLog` slots overwrite `v1 → v2` in place. Confirmed Step 10 `next` callout matches `content/caching/subject.js` (`LLM KV Cache & Prefix Caching (RadixAttention)`).

## Quiz Fixes

- **Q2 (Option 2):** Replaced `'The browser blocks CSS reuse until max-age drops under 86,400 s'` with `'The browser sends If-None-Match and waits for a 304 Not Modified'` (tests the exact reload behavior that `immutable` suppresses, with matched option length).
- **Q3 (`why`):** Clarified `"Content-addressed build caches"` → `"Remote build caches like Bazel"` for precision on `action_digest`.

## Arithmetic & Checks (`node -e` + CLI)

- Recomputed via `node -e`:
  - `24 * 60 * 60 = 86400` s (1 day TTL)
  - `365 * 24 * 60 * 60 = 31536000` s (1 year TTL)
  - `1000 * (1 - 0.64) = 360` req/s (Step 3 store checks/misses at 64% hit rate; `96 - 64 = 32` percentage-point drop)
  - `480 - 28 = 452` GiB reclaimed; `(452 / 480) * 100 = 94.17%` (`-94%`)
- `npm run validate -- caching/content-addressed-caching`: `0 errors · 0 warnings`.
- `npm run content -- caching/content-addressed-caching --all`: `0 likely mistakes (!) · 0 to review (·)`.
- `npm run facts -- caching`: `600 mentions of known names · 0 names not in caching/facts/caching-2026.json`.
- Visual inspection: inspected all 10 desktop PNGs (`1440×900`) initially, `2, 3, 4, 7, 9, 10` + `4` after final edits, and phone `390×844` on Steps `6` and `8`; deleted all `shots/caching--content-addressed-caching--*.png` files afterwards.

## Open Doubts

- `action_digest` is Bazel's exact Remote Execution API (`Action` protobuf digest) field name; Turborepo calls its equivalent key a task hash and Nix uses input-addressed `.drv` hashes (with experimental `ca-derivations` for output content-addressing). Step 7 and Recap now distinguish build-cache input hashing from OCI layer byte hashing cleanly.
- Traffic (`1,000 req/s`), skew (`50%`, `5%`, `0%`), CI times (`18 → 2 min`), and store sizes (`4 → 8 → 24 → 64 → 480 → 28 GiB`) are illustrative and explicitly marked as such in Step 1.
