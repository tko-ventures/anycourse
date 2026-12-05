# Review: `k8s/pod-networking-cni`

Reviewed `content/k8s/lessons/pod-networking-cni.js` independently against Kubernetes 1.35 docs (`services-networking/_index.md` network model, `dns-pod-service.md`), CoreDNS behaviour observed in a throwaway `rancher/k3s:v1.35.11-k3s1` container (CoreDNS `log` enabled via the k3s `coredns-custom` ConfigMap), `content/k8s/subject.js`, `notes/k8s/plan.md`, `docs/REVIEW.md`, and `docs/AUTHORING.md`.

## 1. Facts & Arithmetic Verified

- **Flat network model (`services-networking`):** "Each pod in a cluster gets its own unique cluster-wide IP address… without the use of proxies or address translation (NAT)". Matches Step 1.
- **Pod `/etc/resolv.conf` (lab, `prod` Namespace):** `search prod.svc.cluster.local svc.cluster.local cluster.local` / `options ndots:5` (nameserver is `10.43.0.10` on k3s; the lesson's `10.96.0.10` is the kubeadm default, so it is fine as an illustration).
- **ndots amplification (lab, glibc `getent ahosts api.stripe.com` from a `prod` Pod):** exactly `8` CoreDNS queries: `A`+`AAAA` for `api.stripe.com.prod.svc.cluster.local.`, `.svc.cluster.local.`, `.cluster.local.` (all `NXDOMAIN`, answered authoritatively in under 0.3 ms), then `A`+`AAAA` for `api.stripe.com.` (forwarded upstream, 11–39 ms). `4 × 2 = 8` is right.
- **Fixes (lab):** `api.stripe.com.` (trailing dot) → `2` queries. A Pod with `dnsConfig.options: [{name: ndots, value: "2"}]` gets `options ndots:2` and sends `2` queries for `api.stripe.com` (`2 ≥ 2` → absolute first). The short name `checkout.prod.svc.cluster.local` from that Pod matched suffix #1 with `2` queries.
- **Cross-Namespace short name (lab):** `checkout.staging` tries `checkout.staging.prod.svc.cluster.local` (NX) first, then `checkout.staging.svc.cluster.local` → it hits the **second** suffix, as the Step 6 callout says.
- **Arithmetic recomputed (`node -e`):** `4 × 2 = 8`, `1 × 2 = 2`, `3 × 2 + 4 = 10`, `3 + 1 = 4`. Metrics match text, `changes` and diagrams on every step.

### Errors fixed

- **#4 / quiz 1 / recap: container restart ≠ new Pod IP.** Before: "`Checkout` crashes and restarts. The CNI plugin gives the replacement Pod a new IP"; callout "Every restart… hands out a fresh IP"; quiz 1 "After `Checkout` restarts"; recap "Pod IPs change on restart". After: a rollout **replaces** the Pod; the callout says a container restart keeps the IP and a replacement Pod gets a new one; quiz and recap match. Evidence (lab): `crictl stop` on the container → Pod IP stayed `10.42.0.7`, `restartCount 1`; deleting and recreating the Pod → `10.42.0.8`. Title → "Hardcoded Pod IPs break when the Pod is replaced"; panel line and `changes` updated.
- **#7 DNS latency 18 ms → 10 ms.** 18 ms had no derivation and did not fit Step 6 (~2 ms per in-cluster round trip) or Step 8 (4 ms for the external lookup). Now `3 × 2 ms` wasted NXDOMAIN round trips + `4 ms` external = `10 ms` (illustrative), with the sum in the body; metrics and `changes` in #7 and #8 updated. (glibc sends A and AAAA in parallel per name, so 4 sequential round trips, not 8.)
- **#5 title/goal:** "CoreDNS maps Service names to stable cluster names" (circular) → "CoreDNS maps stable Service names to ClusterIPs". `changes` line "CoreDNS (10.244.1.10)" named an IP shown nowhere → "CoreDNS (kube-dns Service)".
- **#6 callout:** "cross-Namespace calls like `orders-db.prod`": Orders DB is in `prod` (see `namespaces-labels`), so that call is not cross-Namespace → `checkout.staging`.
- **#9 BGP vs VPC:** "A native VPC or BGP CNI assigns real subnet IPs to Pods" was wrong for BGP CNIs (Calico advertises Pod CIDRs; it does not take cloud subnet IPs). Now: VPC CNIs take Pod IPs from the VPC subnet, BGP CNIs advertise Pod CIDRs; the IP-exhaustion catch is scoped to VPC CNIs (body + panel "VPC CNI catch").

## 2. Learnability & Diagram Polish

- **#3:** "the tunnel adds an encapsulation hop" → states that the lesson *counts* encap/decap as an extra hop (physically it is still one node-to-node trip), so the `hops` metric is not mistaken for a router hop count.
- **#8 `changes`:** added the `api.stripe.com.` box relabel; **#9 `changes`:** added the renumbering into VPC subnets `10.0.1.0/24` / `10.0.2.0/24`.
- Terms defined on first use: CNI, veth (#2), overlay network (#3), CoreDNS (#5), search domain (#6), ndots (#7). Sentences ≤ 22 words; bodies 54–84 words (recap 108).

## 3. Quiz Review

- **Quiz 1** reworded for the replaced-Pod scenario; option 0 now "CNI blocks cross-node Pod IPs once a rollout has started" (55/59/59 chars); `why` adds that a container restart in the same Pod keeps the IP.
- Quizzes 2–4 checked; answers `[1, 2, 0, 1]`, single defensible answer each.

## 4. Open Doubts

- Latency numbers stay illustrative: in the lab the in-cluster NXDOMAIN answers took < 0.3 ms; the real cost of ndots amplification is mostly query load on CoreDNS/conntrack, plus upstream lookups when node search domains are inherited.
- Trailing-dot FQDNs can upset some HTTP/TLS clients (Host header / SNI with a trailing dot); not mentioned, beyond scope.
- With `ndots: 2`, a name like `orders-db.prod.svc` (2 dots) now goes to the root first and wastes a lookup. The #8 tip only promises that single-word names keep working, which is true.

## 5. Verification Commands & Output

```sh
npm run validate -- k8s/pod-networking-cni
# 1 lessons checked, 10 steps · 0 errors · 0 warnings
npm run content -- k8s/pod-networking-cni --all
# 1 lesson · 0 likely mistakes (!) · 0 to review (·)
```

Lab (container `rv-podnet-k3s`, removed afterwards): `kubectl -n kube-system create cm coredns-custom --from-literal=log.override=log`, restart CoreDNS, then `getent ahosts <name>` from `debian:bookworm-slim` Pods in `prod` and `kubectl -n kube-system logs deploy/coredns`. Restart test: `crictl stop -t 0 <cid>` (IP unchanged, restartCount 1) vs delete + recreate (new IP).

Screenshots: desktop 1440×900 for Steps 1–10, phone 390×844 for Steps 7 and 9, all read and then deleted.
