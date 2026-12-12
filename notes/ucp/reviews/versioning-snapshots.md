# Review: `ucp/versioning-snapshots` — Release Snapshots, Versioning & `requires`

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/overview/index.md` (§Version Requirements, §Error Handling, §Versioning: Version Format, Protocol Version, Capability Versions, Backwards Compatibility, Component Versioning and Release Snapshots, Third-party extensions)
  - `docs/versioning.md` (release-branch code freeze, backports, `!` PR titles, 2-week Discussions notice, Governance Council exceptions)
  - `docs/documentation/announcements.md` (`v2026-01-23`, `v2026-04-08`)
  - `source/schemas/ucp.json` (`$defs.version`, `$defs.version_constraint`, `$defs.requires`, `$defs.business_schema.properties.supported_versions`)

## Findings & Fixes

1. **`supported_versions` value format (`#step 3`, `quiz 1`):**
   - *Before → After:* `leafPanel` in `#step 3` and `quiz 1` showed bare relative paths (`"/ucp/2026-04-08"`, `"/ucp/2026-01-23"`), whereas `source/schemas/ucp.json#/$defs/business_schema` specifies `"supported_versions": { "propertyNames": { "$ref": "#/$defs/version" }, "additionalProperties": { "type": "string", "format": "uri" } }` and `overview/index.md` uses full HTTPS URIs. Updated `leafPanel` to `"https://.../04-08"` / `"https://.../01-23"` and `quiz 1` to `"an HTTPS leaf URI"`.
2. **Code-freeze vs `main` breaking-PR wording (`#step 5`):**
   - *Before → After:* `#step 5` callout stated `"Once release/2026-08-25 enters code freeze, breaking PRs require ! in the title and 2-week notice in Discussions"`, which could suggest breaking PRs normally target the frozen release branch. Clarified to `"Frozen release/2026-08-25 takes only approved backports; breaking PRs target main with ! in the title and 2-week notice in Discussions."` (aligned with `#step 6` and `docs/versioning.md`).

## Verified Without Changes

- **Protocol facts & arithmetic:**
  - `YYYY-MM-DD` date snapshots, ban on `"draft"` in public discovery, and transport bindings sharing service `version` (`OpenAPI`/`OpenRPC` `info.version` as release metadata only) verified against `overview/index.md`.
  - `version_unsupported` (`HTTP 422` / MCP `-32001`, optional `continue_url`), `supported_versions` leaf-profile `ucp.version` equality check and ban on `supported_versions` inside leaves, and banning cross-leaf capability merging verified against `overview/index.md` §Protocol Version.
  - Per-entry `dev.ucp.*` version skew rule (reject skewed entry as absent, continue with valid entries), in-place `release/D` backports (safe backwards-compatible additions vs Governance Council defect exceptions), independent third-party extension dates, and `requires` (`protocol` and `capabilities` inclusive `min`/optional `max`, keys subset of `$defs`, verified after selection and triggering re-pruning) verified against `overview/index.md` and `ucp.json`.
  - Release dates `2026-08-25`, `2026-04-08`, `2026-01-23` verified against `announcements.md`; `3` snapshots (`3×` matrix) verified via `node -e`.
- **Cross-lesson & style:** `<span class="term">` terms (`release snapshot`, `supported_versions`, `version skew`, `backport`) have zero duplicates across Lessons 1–6 (`supported_versions` was only forward-referenced in a `profiles-discovery` `#step 2` tip); `summary` (98 chars ≤ 110) and `short` labels (≤ 13 chars) pass; zero em dashes; typographic apostrophes used throughout; `next` callout matches `Primitives: Constraints, Actions, Policies & Units` in `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `2, 0, 3, 1`), balanced option lengths, accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/versioning-snapshots (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected desktop PNGs (`1`–`10` + re-shots `3,5`) and mobile dark PNG (`8.dark`, `390x844`), then deleted generated `shots/ucp--*.png`.
