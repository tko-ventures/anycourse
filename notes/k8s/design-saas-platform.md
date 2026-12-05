# Writer notes: `k8s/design-saas-platform`

Synthesis lesson opening Module 09. Harbor Shop's stateless web tier (Storefront, Checkout) is
assembled one mechanism per step, each step naming the lesson that taught it (by title) instead
of re-teaching it. Orders DB is drawn but left to `design-stateful-data`.

## Deviations from the plan

- **Metrics.** The plan had `avail` (99.0 → 99.99 %) and `p99` (180 → 38 ms). Neither could be
  derived from anything the steps change, so they were replaced by countable metrics:
  `zones` (1 → 3), `site` (served / cut off), `gaps` (an 8-item checklist listed in step 1,
  one item closed per solution step), and `addons` (components the platform team installs and
  upgrades beyond the bare cluster: 0 → 8). The add-on count is the "cost" side the plan's
  storyboard lacked and leads into `when-not-k8s`.
- **Steps.** 12 instead of 10: added a `problem` step (6, default deny locks out the Gateway, a
  seam between two earlier lessons) and a `tradeoff` step (11, the add-on bill). Plan steps
  "immutable config" and "GitOps & observability" kept; `EndpointSlice` only appears in passing.
- Replica counts (2, 3, 6), HPA bounds (3–12) and the 90/10 canary are illustrative design
  choices; step 5's callout says so.

## How claims were checked

**Consistency with earlier lessons** (read in full or via their text dump): every default and
name reused here matches the source lesson's wording:

| Claim here | Source lesson |
| --- | --- |
| Gateway in `infra`, cert from `certs` via ReferenceGrant, `allowedRoutes` selector, weights 90/10, conformance report | Ingress & the Gateway API |
| startupProbe 12 × 5 s = 60 s, liveness never checks DB, `preStop` sleep 5, grace default 30 s | Probes & Graceful Shutdown |
| Guaranteed = requests == limits; requests needed by scheduler and HPA | Requests, Limits & Pod QoS; HPA lesson ("No CPU request, no utilization") |
| Native sidecar: `restartPolicy: Always` in initContainers, starts first, stops last | Pods, Containers & Sidecars |
| `maxSkew: 1`, zone key, `DoNotSchedule`, `nodeTaintsPolicy: Honor`, PDB `maxUnavailable: 1`, `unhealthyPodEvictionPolicy: AlwaysAllow`, PDB gates only evictions | Taints, Topology Spread & Disruption Budgets |
| `autoscaling/v2`, `ceil(current × metric / target)`, 300 s scale-down default, VPA vs HPA on CPU | HPA, VPA & Event-Driven Scaling |
| Karpenter launches for Pending Pods by requests/spread, consolidation via Eviction API (PDBs hold), PriorityClass preemption, nodes take minutes | Cluster Autoscaler, Karpenter & Preemption |
| default deny, DNS needs UDP+TCP 53 to `k8s-app: kube-dns`, AND in one `from` item | NetworkPolicies & Zero-Trust Traffic |
| `automountServiceAccountToken: false` | Authentication & ServiceAccounts |
| RoleBinding of a ClusterRole per Namespace | RBAC |
| PSA `restricted` via Namespace label; non-root, drop ALL | SecurityContexts & Pod Security Admission |
| VAP (CEL in kube-apiserver), `registry.harbor.shop/` + no `latest`, webhooks `failurePolicy: Fail` risk | Admission Webhooks & ValidatingAdmissionPolicy |
| immutable ConfigMap per release name, ExternalSecret, KMS v2 encryption at rest, synced Secret still needs RBAC | ConfigMaps, Secrets & Env Injection |
| Argo CD `selfHeal`, prune, `Prune=false`, no CI cluster creds | Helm, Kustomize & GitOps Controllers |
| Prometheus + kube-state-metrics + kubelet, alert on symptoms, stdout logs | Logs, Prometheus Metrics & Pod Debugging |

**New facts, checked against primary sources or a lab:**

- *Probes pass under default deny* (step 6, quiz 1): kubernetes/website
  `network-policies.md` (main): "traffic to and from the node where a Pod is running is always
  allowed, regardless of the IP address of the Pod or the node".
- *Lab* (throwaway container `w-saas-k3s`, `rancher/k3s:v1.35.11-k3s1`, bundled Traefik
  3.7.19 in `kube-system` as the proxy; container and its 4 anonymous volumes removed):
  - Storefront (busybox httpd :8080, readiness + liveness httpGet) behind an Ingress served
    `200 OK` through Traefik.
  - After `default-deny-all` (`podSelector: {}`, `[Ingress, Egress]`): 5/5 requests `502 Bad
    Gateway`; both Pods stayed `1/1 Running` with 0 restarts after 66 s, EndpointSlice still
    listed both IPs, no Unhealthy events; `nslookup` from a prod Pod: "connection timed out; no
    servers could be reached".
  - Adding ingress from `kube-system` AND `app.kubernetes.io/name: traefik` on TCP 8080, and
    egress to `k8s-app: kube-dns` UDP/TCP 53: 3/3 `200 OK`, DNS answered; a stray `prod` Pod
    (`app=other`) still could not reach Storefront.
  - k3s bundles metrics-server and Traefik (`kubectl get pods -n kube-system`), used in step 11.
  - The lab used Traefik through an Ingress, not a Gateway; the proxy path (proxy Pod in
    another Namespace → app Pod) is the same.
- *`view` reads Pod logs, not Secrets* (step 8): kubernetes/kubernetes
  `plugin/pkg/auth/authorizer/rbac/bootstrappolicy/testdata/cluster-roles.yaml` (master):
  `system:aggregate-to-view` lists `pods`, `pods/log`, `pods/status`, no `secrets`.
- Arithmetic (`node -e`): ceil(3 × 100 / 50) = 6; 12 × 5 = 60; gap list 1+2+1+3+1 = 8;
  add-ons 1 + 2 + 1 + 1 + 3 = 8.

`npm run validate -- k8s/design-saas-platform`: 0 errors, 0 warnings. `npm run content -- …
--all`: 0 / 0 (one deliberate `continuity@step 4` ignore: Pods are rescheduled from zone a into
a·b·c). `npm run facts -- k8s`: 0 unknown names. Screenshots read at 1440×900 (all 12) and
390×844 (steps 7, 10, 12 dark; the phone view pans to the changed span, like other lessons).

## Doubts

- The add-on count is a modelling choice: the policy CNI is counted (a swap, not an addition),
  the Gateway controller and its CRDs count as one, Alertmanager is folded into Prometheus.
  Managed clusters may bundle some (GKE/EKS specifics not checked, so not claimed).
- "Admission" box stands for kube-apiserver admission; Argo CD → Admission arrow means "applies
  through the API server".
- `checkout-critical` PriorityClass and `minReplicas: 3` (one per zone) are design choices, not
  defaults. Karpenter was not run (needs a cloud); its claims rest on the reviewed
  cluster-autoscaling lesson.
