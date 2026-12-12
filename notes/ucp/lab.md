# UCP Ground-Truth & Lab Verification Notes

- **Normative Release Pin:** `v2026-08-25` (`Universal-Commerce-Protocol/ucp` tag `1c225995e9db9808c23fc6440fc70f38b27d914a`, served at `https://ucp.dev/2026-08-25/` / `ucp.dev/latest/`)
- **Pinned Draft Commit:** `main@6ebfda2aa3675c38a11c048cac85185eab9fbc3f` (`2026-12-11`, `https://ucp.dev/draft/`)
- **Ground-Truth JSON:** [`content/ucp/facts/ucp-v2026-08-25.json`](../../content/ucp/facts/ucp-v2026-08-25.json) (79 verified names dumped by `node content/ucp/facts/dump-facts.mjs`)

## Verified Lab Run (`node content/ucp/lab/run-experiments.mjs`)

1. **Authority Binding Derivation:**
   - Verified `dev.ucp.shopping.checkout` accepts `https://ucp.dev/...` and `https://shopping.ucp.dev/...` (`prefix`).
   - Verified `com.example.pay` accepts `https://pay.example.com/...` (`exact`).
   - Verified rejections: `com.examplecorp.pay` from `https://example.com/...` (`prefix_mismatch`), `https://ucp.dev@evil.example/...` (`userinfo_forbidden`), `https://203.0.113.10/...` (`ip_host_forbidden`), `http://ucp.dev/...` (`non_https`), `com.example.pay` from `https://cdn.example.com/...` (`prefix_mismatch`).
2. **Capability Intersection & Orphan Pruning:**
   - Case A: Hearth & Roam + Compass intersect on `dev.ucp.shopping.cart` and `dev.ucp.shopping.discount`; `dev.ucp.shopping.fulfillment` and `com.hearthandroam.giftwrap` are pruned as orphans because `dev.ucp.shopping.checkout` was missing.
   - Case B: Version mismatch on `dev.ucp.shopping.checkout` (`2026-04-08` vs `2026-08-25`) triggers transitive pruning of `dev.ucp.shopping.fulfillment` and `com.hearthandroam.giftwrap`.
3. **REST & MCP Equivalence + Idempotency + Escalation:**
   - Ephemeral local server (`127.0.0.1`) runs Hearth & Roam checkout for Kettle (6500¢) + Whole-Bean Coffee (250 × 10^-3 kg @ 7200¢/kg = 1800¢) - `ROAST10` (830¢) = 7470¢ in `requires_escalation` with `continue_url`.
   - Adding buyer email + 500¢ shipping updates session to `ready_for_complete` (7970¢) and `completed` (`order.id = ord_chk_1`).
   - `Idempotency-Key` replay returns original response without duplicating state; MCP `tools/call` (`create_checkout`) emits matching `totals` and `ucp.capabilities`.
4. **RFC 9421 Signatures & Key Rotation:**
   - Local `/.well-known/ucp` serves dual JWKs (`compass-es256-2026-08` `ES256` + `compass-ed25519-2026-09` `EdDSA`).
   - Verified signing/verification with both `ES256` and rotated `EdDSA` keys over `@method`, `@path`, and `Content-Digest` (`sha-256=:...:`), plus HTTP `400 digest_mismatch` on body tampering.
5. **Sale-Basis Quantities (`overview/index.md#quantities-and-units`):**
   - Verified `price × quantity × 10^-scale` with `BigInt` (`unit: KGM`, `scale: 3`, `increment: 50`, `quantity: 250`, `price: 7200`) computes exact `1800` cents with zero IEEE-754 float drift.
