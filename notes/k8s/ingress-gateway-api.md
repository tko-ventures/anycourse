# Writer notes: `k8s/ingress-gateway-api`

11 steps (the plan had 10). The plan's step 6–7 merged route attachment and ReferenceGrant into one idea. They are two separate handshakes, so the lesson teaches them separately:
`allowedRoutes` (step 5 problem → step 6 fix) for HTTPRoute → Gateway attachment, and ReferenceGrant (step 8) for a reference into another namespace. Step 8 uses the Gateway → TLS Secret in `certs`, which is the case the CRD text and the docs name. The quiz `why` and the step 8 callout mention the HTTPRoute → Service case, which was tested in the lab.

Metric `routes` ("Routes attached") is the Gateway listener's `status.listeners[].attachedRoutes`. It is null before a Gateway exists.
Public LBs goes 3 → 1 → 2 (Ingress and Gateway both live during the migration) → 1 after cutover in step 8.

## How the claims were checked

**Kubernetes blog, "Ingress NGINX Retirement: What You Need to Know"** (2025-11-11, https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/). Quotes:
- "Best-effort maintenance will continue until March 2026. Afterward, there will be no further releases, no bugfixes, and no updates to resolve any security vulnerabilities".
- "Existing deployments of Ingress NGINX will continue to function".
- "Consider migrating to Gateway API, the modern replacement for Ingress".
- The post also names the snippets annotations as a security flaw.

The retirement did happen. The GitHub API shows `kubernetes/ingress-nginx` with `archived: true`, a last push on 2026-03-23, and last releases (helm-chart-4.15.1 and others) on 2026-03-19.

**kubernetes.io Ingress concept page:**
- "The Ingress API has been frozen."
- "The Kubernetes project recommends using Gateway instead of Ingress."
- "You must have an Ingress controller… Only creating an Ingress resource has no effect."
- "Ingress resource only supports rules for directing HTTP(S) traffic."
- Controllers "frequently use annotations".
- apiVersion `networking.k8s.io/v1` (also in facts).

**Ingress-NGINX annotations doc** (`docs/user-guide/nginx-configuration/annotations.md`): `canary`, `canary-weight`, `canary-by-header`, `canary-by-header-value`. A canary needs a second Ingress marked `canary: "true"`.

**Gateway API v1.7.0.** This is the latest release (2026-10-29, GitHub releases API). Sources: `standard-install.yaml` from the release, plus docs at tag v1.7.0:
- Listener `allowedRoutes` defaults to `namespaces.from: Same`, with enum `All | Selector | Same`.
- `backendRefs[].weight` defaults to 1 and is "weight/(sum of all weights)", not a percentage.
- `certificateRefs` to another namespace is invalid without a ReferenceGrant in the target namespace, and the listener then reports `ResolvedRefs=False`, reason `RefNotPermitted`.
- GatewayClass is `scope: Cluster`.
- The standard CRDs include GRPCRoute, TLSRoute, TCPRoute and UDPRoute.
- Header match `Exact` is Core. Request timeouts are Extended (`http-timeouts.md`, "HTTPRouteRequestTimeout").
- ReferenceGrant went to `v1` in Gateway API v1.5 (CHANGELOG/1.5). The lesson gives no apiVersion for it, because facts still lists it under v1beta1.
- Personas (infrastructure provider, cluster operator, application developer) come from `roles-and-personas.md`. The 90/10 example comes from `traffic-splitting.md`.

**ingress2gateway** (kubernetes-sigs, not archived): its README says it translates Ingress and provider-specific resources, and lists an ingress-nginx provider. It "is not intended to copy annotations".

**Lab.** Container `w-gw-k3s` ran `rancher/k3s:v1.35.11-k3s1` with Traefik enabled. It was removed afterwards.
- k3s installs Gateway API CRDs with the annotation `gateway.networking.k8s.io/bundle-version: v1.7.0` (standard channel).
- Bundled Traefik is `3.7.19`. Its Gateway provider was enabled through a HelmChartConfig, which gives GatewayClass `traefik`.
- Gateway `infra/harbor-gw`, with `allowedRoutes` omitted, was defaulted to `from: Same`. HTTPRoute `prod/checkout` showed `Accepted=False NotAllowedByListeners`, and requests got `404`.
- After labelling `prod` and setting `from: Selector`, the route showed `Accepted=True` and `attachedRoutes` was 1. A namespace selector also excludes the Gateway's own namespace unless that namespace is labelled.
- Weights 90/10 gave 900 v1 and 100 v2 over 1,000 requests. A request with `x-canary: true` always reached v2. A backendRef without a weight was defaulted to `weight: 1`.
- HTTPRoute in `infra` → Service `prod/storefront` without a grant: `ResolvedRefs=False RefNotPermitted` ("missing ReferenceGrant") and HTTP 500. With a ReferenceGrant in `prod` (from HTTPRoute/infra to Service storefront): `ResolvedRefs=True` and 200.

**Illustrative, not measured:** the 3-LB/3-cert starting point, the hostnames, and the claim that "every path returns 404" in step 5. Step 5 matches Traefik's behaviour, but it depends on the implementation.

## Checks

- validate: 0 errors, 0 warnings.
- content `--all`: 0 likely mistakes, 0 to review. `goal-step@goal 3` is ignored on purpose, because step 3 teaches it and the recap only repeats it.
- facts: 0 unknown names. Vendor annotations are written without the `nginx.ingress.kubernetes.io/` prefix, except the bare prefix itself.
- Screenshots: desktop, all 11 steps; phone 390×844, step 8. Read, then deleted.

## Doubts

- The 900/100 split is exact on Traefik's weighted round-robin. Other implementations may be random, and the spec allows "some epsilon".
- The step 10 point that an L7 proxy hop is a cost compares against an L4 LB, not against Ingress, which also proxies.
