# UCP Verification Lab (`content/ucp/lab/`)

Zero-dependency local Node 18+ verification harness for empirical protocol mechanics in the **Universal Commerce Protocol** (`ucp`) course.

## What `run-experiments.mjs` Verifies

1. **Authority Binding Derivation:** Exact, prefix, and reject cases (`https` requirement, `user:pass@` userinfo rejection, IP-literal / `localhost` rejection, label-boundary matching vs `com.examplecorp`).
2. **Capability Intersection & Orphan Pruning:** Exact `YYYY-MM-DD` version intersection, pruning of single/multi-parent extensions when parents miss negotiation, and transitive pruning loops.
3. **REST & MCP Checkout Equivalence:** Shared Hearth & Roam engine serving both REST routes (`/checkout-sessions*`) and MCP JSON-RPC (`tools/call`) on an ephemeral localhost server (`127.0.0.1:0`), verifying identical `ucp` metadata, minor-unit totals, `requires_escalation` + `continue_url`, and `Idempotency-Key` replay/409 handling.
4. **RFC 9421 Signatures & Key Rotation:** Real `ES256` (P-256) and `EdDSA` (Ed25519) signing over `@method`, `@path`, and `Content-Digest` (`RFC 9530`), public JWK lookup from `/.well-known/ucp` `keys[]`, zero-downtime key rotation, and `digest_mismatch` tamper rejection.
5. **Sale-Basis Quantities:** Integer step arithmetic (`steps × 10^-scale` of `unit`) and minor-unit cents without IEEE-754 floating-point drift.

## Run

```sh
node content/ucp/lab/run-experiments.mjs
```

Refresh ground-truth schema dump from `Universal-Commerce-Protocol/ucp` (`v2026-08-25` + `main@6ebfda2`) and run facts validation:

```sh
node content/ucp/facts/dump-facts.mjs
npm run facts -- ucp
```
