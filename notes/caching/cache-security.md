# `caching/cache-security` — Verification & Author Notes

## Scope & Story
- **Lesson:** `Web Cache Poisoning, Cache Deception & Tenant Isolation` (`level: 'intermediate'`, `minutes: 11`, 11 steps, 4 metrics: `poisonedResp`, `piiLeaked`, `keyedInputs`, `aclIsolated`).
- **Shared World Cast:** `Shoppers` (`users`, `orange`), `Attacker` (`alert`, `red` during active attacks), `Tenant B` (`user`, `orange`), `CDN Edge` (`globe`, `teal` inside `CDN Edge` zone + `edge cache` log), `Guard / ACL` (`shield`, `amber`), `Product page` (`service`, `blue`), `Valkey L2` (`layers`, `teal` inside `Valkey L2` zone + `keyspace` log), and diagnostic `panel`. Uses custom `http` and `inval` packet kinds.
- **Recap `next` callout:** Points to `Observability, Hot-Key Detection & Safe Warming`.

## Verified Facts & Live Engine Checks
- **HTTP caching & header specs (`content/caching/facts/caching-2026.json`):** `Cache-Control`, `Vary`, `no-store`, and `no-cache` verified against `RFC 9110` / `RFC 9111`.
- **Web Cache Poisoning & `Vary` limitations:** Unkeyed forwarding headers (`X-Forwarded-Host`) combined with a throwaway cache-buster query (`?cb=1`) allow safe reflection probing before poisoning the shared `/products/A` key. Relying on `Vary: X-Forwarded-Host` alone exposes origin-read headers in responses and breaks when proxies normalize or drop forwarding headers inconsistently.
- **Web Cache Deception:** Path-mapping discrepancies such as `/account/orders;x.css` (or `/account/orders/x.css`) exploit extension-based CDN caching (`*.css`) when the origin strips or ignores the suffix and omits `Cache-Control: private, no-store`.
- **Live Valkey `9.2.2` (`valkey/valkey:9`) & Redis `8.12.2` (`redis:8`) ACL check:**
  - Verified directly against `valkey/valkey:9`:
    - `ACL SETROLE tenant-a +@read +@write -@dangerous ~tenant:a:*` → `OK`
    - `ACL SETUSER svc-a on >secretpass role=tenant-a` → `OK` (`ACL SETUSER` role assignment requires `role=<name>`, not `role:<name>`)
    - `ACL DRYRUN svc-a GET tenant:a:product:A` → `OK`
    - `ACL DRYRUN svc-a GET tenant:b:product:A` → `User svc-a has no permissions to access the 'tenant:b:product:A' key`
    - `ACL DRYRUN svc-a KEYS *` → `User svc-a has no permissions to run the 'keys' command`
  - Verified against `redis:8` (`8.12.2`): `ACL HELP` lists `SETUSER`, `GETUSER`, `DELUSER`, `DRYRUN`, `LIST`, etc., and does **not** include `ACL SETROLE` (so the lesson accurately attributes `ACL SETROLE` to Valkey 9.2+ and notes `ACL SETUSER` for Redis 8).

## Illustrative Numbers & `node -e` Verification
- Request rates (`900 req/min` on `/products/A`, `45 accounts/min` in Step 6 deception, `120 leaks/min` in Step 8 cross-tenant collision) are explicitly marked as **illustrative** in Step 1.
- Verified via `node -e`:
  - `summary` length: `95` chars (`≤ 110`)
  - `steps`: `11` (`short` labels `5–13` chars; body word counts `43–98` words)
  - `quiz`: 4 questions, answer indices `[2, 0, 3, 1]`, option lengths `[76,77,75,77]`, `[76,76,76,76]`, `[78,77,77,76]`, `[75,77,75,77]`.

## Checks & Visual Inspection
- `npm run validate -- caching/cache-security`: **0 errors · 0 warnings**.
- `npm run content -- caching/cache-security --all`: **0 likely mistakes (!) · 0 to review (·)**.
  - Deliberate `checks.ignore`: `['continuity@step 6', 'continuity@step 8']` because `edgeLog` clears scenario-specific entries when moving from Poisoning/`Vary` shards (Step 5) to Cache Deception (Step 6) and to Tenant Isolation (Step 8).
- `npm run facts -- caching`: **744 mentions of known names · 0 names not in `caching/facts/caching-2026.json`**.
- Inspected all 11 desktop PNGs (`npm run shot -- caching/cache-security all`) plus mobile `390x844` on Step 6; caught and HTML-escaped `<id>` in Step 9 title and Step 10 `changes`, shortened `edgeLog`/`vkLog` bottom marks (`XSS!`, `ten:a`/`ten:b`, `allow`/`deny`) and Step 9 link label (`prefixed`), re-rendered and verified updated PNGs, and deleted all `shots/caching--cache-security--*.png` files afterwards.
