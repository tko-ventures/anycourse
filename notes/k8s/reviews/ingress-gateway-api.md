# Review: `k8s/ingress-gateway-api`

Reviewed `content/k8s/lessons/ingress-gateway-api.js` independently against Gateway API v1.7.0 `standard-install.yaml` (release asset, CRD descriptions), the Kubernetes blog "Ingress NGINX Retirement: What You Need to Know" (2025-11-11), the kubernetes.io Ingress concept page (`kubernetes/website` main), the ingress2gateway README and its ingress-nginx provider README, a fresh k3s `v1.35.11-k3s1` container (`rv-gw-k3s`, Traefik enabled; removed afterwards), `content/k8s/facts/`, `docs/REVIEW.md` and the writer's notes.

## 1. Facts & Arithmetic Verified

- **Retirement (blog):** "Best-effort maintenance will continue until March 2026. Afterward, there will be no further releases, no bugfixes, and no updates to resolve any security vulnerabilities"; "Existing deployments of Ingress NGINX will continue to function"; "Consider migrating to Gateway API, the modern replacement for Ingress". Step 3, its callout and the recap match.
- **Ingress page:** "The Ingress API has been frozen."; "Ingress resource only supports rules for directing HTTP(S) traffic"; Kubernetes "recommends using Gateway instead of Ingress".
- **Gateway API v1.7.0:** latest release (published 2026-10-29, GitHub releases API). Standard channel CRDs: BackendTLSPolicy, GatewayClass, Gateway, GRPCRoute, HTTPRoute, ListenerSet, ReferenceGrant, TCPRoute, TLSRoute, UDPRoute, so step 9's "GRPCRoute, TLSRoute, TCPRoute and UDPRoute" in the standard CRDs is right. ReferenceGrant serves v1 (storage) and v1beta1; the lesson gives no apiVersion, fine.
- **404 on refused routes is spec, not just Traefik:** HTTPRoute `rules` description: "When no rules matching a request have been successfully attached to the parent a request is coming from, a HTTP 404 status code MUST be returned." Step 5 and the legend stand. (The writer's notes called this implementation-dependent; it is not.)
- **Match precedence (step 7, "the more specific match wins"):** spec order is Exact path, longest Prefix, method, largest number of header matches, query params. Both rules are `PathPrefix /api`; the header rule wins on header count. Correct.
- **Weights:** "weight/(sum of all weights)… there may be some epsilon… Weight is not a percentage"; weight 0 forwards no traffic (step 7 callout); default 1. Quiz 2: `node -e "console.log(30/(90+30))"` → 0.25. Step 7: 10/(90+10) = 10%.
- **Timeouts Extended** (`Support: Extended` on HTTPRouteRule `timeouts`). **ingress2gateway** converts ingress-nginx `canary`, `canary-weight`, `canary-by-header(-value)` annotations; `canary-by-cookie` / header-pattern are "Recognized but not converted" → "its output needs review" is fair.

### Errors / overstatements fixed

- **#7:** "In a k3s v1.35 lab, with the bundled Traefik 3.7 as Gateway controller, 1,000 requests split exactly 900 / 100." → added "The spec allows some error, so other controllers may split less evenly." (the exact split is Traefik's weighted round-robin; spec allows "some epsilon"). Also dropped "bundled": k3s bundles Traefik but its Gateway provider must be enabled via HelmChartConfig.
- **#10:** "its proxy Pods are an L7 hop every request now takes" → "Most run proxy Pods in the cluster, an L7 hop that a plain L4 load balancer never added." (cloud-managed Gateways need not run in-cluster Pods, and versus Ingress there is no extra hop).

## 2. Learnability & Diagram

- **#4:** the scene showed requests flowing Gateway → apps and succeeding, yet step 5 (same state) finds every route refused with 404. Route links are now dashed with no traffic; `changes` says "(dashed: not tested yet)". #5 `changes` now "Test requests sent: Gateway → apps links fail with 404"; #6 "links back to normal" → "links carry traffic".
- Terms defined on first use; next-lesson pointer (NetworkPolicies & Zero-Trust Traffic) matches the outline.

## 3. Quiz

No changes. Four scenario questions, answers at [1, 0, 2, 1], one defensible answer each, balanced option lengths.

## 4. Experiments (k3s v1.35.11-k3s1, container `rv-gw-k3s`, removed)

```
CRDs: all gateway.networking.k8s.io CRDs bundle-version v1.7.0, channel standard
Traefik image: rancher/mirrored-library-traefik:3.7.19
Gateway infra/harbor-gw, allowedRoutes omitted → {"namespaces":{"from":"Same"}}, attachedRoutes 0
HTTPRoute prod/checkout → Accepted=False NotAllowedByListeners; GET /api → HTTP/1.1 404
label prod + from: Selector → Accepted=True, attachedRoutes 1
1000 × GET /api (weights 90/10) → 900 v1, 100 v2; 50 × with x-canary: true → 50 v2
```

## 5. Verification

```
npm run validate -- k8s/ingress-gateway-api   # 11 steps · 0 errors · 0 warnings
npm run content -- k8s/ingress-gateway-api --all   # 0 likely mistakes (!) · 0 to review (·)
npm run facts -- k8s   # 0 names not in k8s/facts/k8s-reference.json
```

Screenshots: desktop all 11 steps, re-shot 4, 7, 8, 10 after edits; phone 390×844 steps 4 and 8. Read, then deleted (written to a scratch dir via `--out`).

## Open doubts

- Step 1's "usually L4" and "L4 LB: TLS passes through to app" simplify: some cloud L4 LBs (e.g. NLB TLS listeners) can terminate TLS. Left as is; marked "usually".
