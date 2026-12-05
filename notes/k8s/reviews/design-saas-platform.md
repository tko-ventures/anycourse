# Review: `k8s/design-saas-platform`

Reviewed `content/k8s/lessons/design-saas-platform.js` independently. Sources: every earlier lesson it cites (`ingress-gateway-api`, `probes-lifecycle`, `resources-qos`, `pods-containers`, `taints-topology-pdb`, `autoscaling-hpa-vpa`, `cluster-autoscaling`, `network-policies`, `serviceaccounts-authn`, `rbac`, `pod-security-contexts`, `admission-policy`, `configmaps-secrets`, `packaging-gitops`, `observability-debugging`), `content/k8s/subject.js`, kubernetes.io `network-policies`, and kubernetes/kubernetes `bootstrappolicy/testdata/cluster-roles.yaml` (master).

## 1. Facts & Arithmetic Verified

- **Reused mechanisms match their source lessons:** Gateway in `infra`, cert in `certs` via ReferenceGrant, `allowedRoutes` selector, 90/10 weights, conformance (Ingress & the Gateway API); `startupProbe 12 × 5 s = 60 s`, liveness never checks Orders DB, `preStop` sleep 5, 30 s grace (Probes); native sidecar starts first / stops last (Pods); `maxSkew: 1`, `nodeTaintsPolicy: Honor` lets cordoned-node drains finish, `unhealthyPodEvictionPolicy: AlwaysAllow`, PDB gates only evictions (Taints/Topology/PDB); `ceil(current × metric / target)`, 300 s scale-down window, VPA off CPU (HPA/VPA); consolidation via Eviction API so PDBs hold, PriorityClass preemption (Cluster Autoscaler/Karpenter); UDP+TCP 53 to kube-dns in kube-system, AND in one `from` item (NetworkPolicies); `selfHeal` reverts `kubectl` edits in seconds (lab: 2 s), `Prune=false` (GitOps); VAP matches Pods, untagged images slip past a `:latest` check (Admission).
- **Lesson titles cited:** all exist in `subject.js`; `next` callout (Design Stateful Data & Queue Workers on Kubernetes) and "the last lesson" (`when-not-k8s`) point the right way.
- **New claims:**
  - Node traffic exemption — kubernetes.io network-policies: "traffic to and from the node where a Pod is running is always allowed, regardless of the IP address of the Pod or the node"; isolated Pods accept "those from the pod's node". Holds.
  - `view` reads logs, not Secrets — `system:aggregate-to-view` lists `pods`, `pods/log`, `pods/status`; `grep -c secrets` on that role's block → `0`. Holds.
- **Arithmetic (`node -e`):** ceil(3 × 100 / 50) = 6; 12 × 5 = 60; gaps 1+1+2+3+1 = 8, closed one per solution step (8→7→6→5→4, 4 held at step 6, →3→2→1→0); add-ons 1 (Gateway ctrl+CRDs) + 2 (metrics-server, Karpenter) + 1 (CNI) + 1 (ESO) + 3 (Argo CD, Prometheus, kube-state-metrics) = 8, matching the step-11 card.

### Errors fixed

- `#guardrails`: `<b>RBAC</b>` → `<b>RBAC: Roles, Bindings &amp; Least Privilege</b>` (real title in subject.js).
- `#guardrails`: "a CEL policy denies images outside registry.harbor.shop/ or tagged latest" → "admits only registry.harbor.shop/ images with a tag other than latest" (admission-policy lesson: untagged images pass a `:latest` check; matches quiz 4's wording).
- `#guardrails`: "A CI job applying nginx:latest is refused" → "A Pod from CI using nginx:latest is refused" (the policy matches Pods; a Deployment apply would be admitted and only its Pods refused).
- `#guardrails`: "prod enforces restricted, so Pods run non-root…" → "so only Pods that run non-root with every capability dropped are admitted" (PSA validates, it does not mutate).
- `#secrets`: "etcd encrypts Secrets at rest with a KMS v2 key" → "The API server encrypts Secrets in etcd with a KMS v2 key" (encryption at rest is done by kube-apiserver, not etcd); split into two sentences (long-text).
- `#allow-list`: "reach `k8s-app: kube-dns`" → "reach the `k8s-app: kube-dns` Pods in `kube-system`" (a bare podSelector in `to` only selects the policy's own Namespace).
- `#pod-spec`: "Checkout is Guaranteed" → "Checkout sets limits equal to requests in every container, so it is Guaranteed" (Guaranteed needs requests == limits in every container, the sidecar included; "sets requests" alone gives Burstable).

## 2. "Add-ons to run" metric

Fair and clearly defined (step 1 callout: components the team installs and upgrades; bare cluster = 0). Counting the policy CNI is defensible (the team now owns its upgrades). It undercounted silently, though: step 10 ships logs off the node (a log agent DaemonSet in the observability lesson) and Prometheus alerts need Alertmanager. Added to `#the-bill`: "The count is a floor: Alertmanager and a log agent, which most teams also run, are left out." Kept 8 rather than renumbering every step.

## 3. Quiz Review

- Q1 option 0 shortened (86 → 71 chars) so the right answer is no longer the obviously longest: "Node-to-Pod traffic is always allowed; the Gateway’s proxy Pods are not".
- Q2–Q4 checked: one defensible answer each; Q2's "refill" also relies on `nodeTaintsPolicy: Honor` dropping the unreachable-tainted zone-c nodes from the skew count, consistent with step 4. Answers at `[0, 1, 2, 1]`; lengths `[71,65,72] [70,71,71] [47,52,59] [69,67,68]`.

## 4. Verification

```sh
npm run validate -- k8s/design-saas-platform   # 12 steps · 0 errors · 0 warnings
npm run content -- k8s/design-saas-platform --all   # 0 likely mistakes · 0 to review
npm run facts -- k8s                           # 0 names not in k8s-reference.json
```

Desktop shots of all 12 steps and phone (390×844) steps 8 and 11-dark read in a fresh `/tmp` dir, then deleted. Layout clean, no overlaps.

## Open doubts

- Phone shots at step 8 show the left of the scene (Karpenter, CNI), not the changed Admission/CI kubectl span; looks like engine pan behaviour in static shots, not a lesson bug.
- The `harbor-gw` box carries no "upgrade" tag in the bill step though its controller is counted; metrics-server is not drawn. The card lists both, so left as is.
- Lab (k3s + Traefik via Ingress) not re-run; the writer's results agree with the network-policies doc.
