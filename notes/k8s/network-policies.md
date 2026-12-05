# Writer notes: `k8s/network-policies`

Scenario: four clients (prod Checkout, Storefront, Analytics; a misconfigured staging Storefront)
can reach `orders-db:5432`. Metrics: open paths to DB, blocked paths, Checkout DNS, policy gaps
(open paths that should not exist). Deviates from the plan's step numbers (`gaps: 1, blocked: 2`
in step 3) because the scenario counts 4 client paths; every step's metrics follow from that count.

## How claims were checked

**Lab:** two throwaway `rancher/k3s:v1.35.11-k3s1` containers (`w-netpol-k3s` with k3s's embedded
network-policy controller; `w-netpol-k3s-nopol` started with `--disable-network-policy`), removed
afterwards. Pods: busybox `httpd -f -p 5432` as `orders-db` (stand-in for Postgres: only the TCP
connect matters) plus busybox clients; probe = `wget` to `orders-db.prod.svc.cluster.local:5432`.

| Lesson claim | Result |
| --- | --- |
| No policy → all 4 paths open (step 1) | all OPEN |
| Policy without enforcement has no effect (step 2) | `--disable-network-policy` cluster: policy listed by `kubectl get netpol`, all 4 OPEN |
| `podSelector app=orders-db`, `policyTypes: [Ingress]`, `ingress: []` blocks everything (step 3) | all 4 blocked (k3s answers "Connection refused"; other CNIs may silently drop) |
| `kubectl describe` wording (step 3 panel) | "`<none>` (Selected pods are isolated for ingress connectivity)" |
| Allow from lone `podSelector app=checkout`, TCP 5432 (step 4); policies additive | only Checkout OPEN with deny + allow side by side |
| Lone `podSelector` = policy's own Namespace (step 4 callout, quiz 4) | staging Pod relabelled `app=checkout` stayed blocked |
| Egress-only-to-DB breaks DNS (step 5) | `nslookup` from Checkout: "no servers could be reached"; dialling the Pod IP `:5432` still worked |
| Egress rule to `kube-system` + `k8s-app=kube-dns`, UDP/TCP 53 fixes it (step 6) | name resolved, Checkout → DB OPEN, `example.com` still blocked |
| `kubernetes.io/metadata.name` set automatically | `kubectl get ns --show-labels` on fresh `prod`/`staging` |
| Two `from` items = OR (step 7) | Checkout, Storefront, Analytics OPEN; staging blocked; `describe` shows two "From:" blocks |
| Same item = AND (step 8) | only Checkout OPEN; `describe` shows one "From:" with both selectors |

**Docs** (kubernetes/website `network-policies.md`, main): "Creating a NetworkPolicy resource
without a controller that implements it will have no effect"; policies "are additive"; both egress
on source and ingress on destination must allow; podSelector alone = same namespace; the
`user: alice` / `role: client` AND-vs-OR example; "A default deny-all egress policy also blocks DNS
traffic"; "What you can't do" list (TLS, explicit deny, logging). Flannel README: "flanneld …
does not natively enforce Network Policies". Cilium `Documentation/security/policy/layer7.rst`:
HTTP rules match `method` and `path`; `deny` is a Cilium policy page.

`npm run facts -- k8s`: 0 unknown names (`networking.k8s.io/v1`, `kubernetes.io/metadata.name`).

## Doubts

- Calico explicit deny: `Action` enum `Allow;Deny;Log;Pass` in projectcalico/calico `api/pkg/apis/projectcalico/v3/policy_common.go` (not run in a cluster).
- "Calico / Cilium" box is a stand-in for any enforcing CNI; the lab enforcer was k3s's
  kube-router-based controller.
- Step 3 tip says to apply allow with deny in real changes: advice, not a measured fact.
